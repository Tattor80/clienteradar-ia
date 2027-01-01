import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const STAGES = ["new","contacted","qualified","proposal","negotiation","won","lost"] as const

const updateSchema = z.object({
  stage:           z.enum(STAGES).optional(),
  title:           z.string().min(1).max(200).optional(),
  serviceInterest: z.string().max(200).optional(),
  valueEstimated:  z.number().positive().optional(),
  probability:     z.number().min(0).max(100).optional(),
  nextAction:      z.string().max(500).optional(),
  nextActionAt:    z.coerce.date().optional(),
}).strict()

async function resolve(userId: string, orgId: string, id: string) {
  const org = await getOrg(userId, orgId)
  if (!org) return null
  const opp = await prisma.opportunity.findFirst({ where: { id, organizationId: org.id } })
  return opp ? { org, opp } : null
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const result = await resolve(session.user.id, session.user.organizationId, id)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const [tasks, interactions] = await Promise.all([
    prisma.task.findMany({
      where: { opportunityId: id, organizationId: result.org.id },
      include: { contact: { select: { id: true, name: true } } },
      orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    }),
    prisma.interaction.findMany({
      where: {
        organizationId: result.org.id,
        contactId: result.opp.contactId,
      },
      include: { analysis: true },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ])

  const contact = await prisma.contact.findUnique({
    where: { id: result.opp.contactId },
    select: { id: true, name: true, company: true, email: true, phone: true, score: true, leadTemperature: true },
  })

  return NextResponse.json({ data: { ...result.opp, contact, tasks, interactions } })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const result = await resolve(session.user.id, session.user.organizationId, id)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const opp = await prisma.opportunity.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ data: opp })
}

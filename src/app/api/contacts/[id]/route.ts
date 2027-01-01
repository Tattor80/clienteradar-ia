import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const updateSchema = z.object({
  name:           z.string().min(1).max(200).optional(),
  company:        z.string().max(200).optional(),
  email:          z.email().optional(),
  phone:          z.string().max(50).optional(),
  status:         z.enum(["new","contacted","qualified","disqualified","customer"]).optional(),
  summary:        z.string().max(2000).optional(),
}).strict()

async function resolveContact(userId: string, orgId: string, contactId: string) {
  const org = await getOrg(userId, orgId)
  if (!org) return null
  const contact = await prisma.contact.findFirst({ where: { id: contactId, organizationId: org.id } })
  return contact ? { org, contact } : null
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const result = await resolveContact(session.user.id, session.user.organizationId, id)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const orgId = result.org.id

  const [interactions, opportunities, insights] = await Promise.all([
    prisma.interaction.findMany({
      where: { contactId: id, organizationId: orgId },
      include: { analysis: true, publication: { select: { id: true, title: true, body: true } } },
      orderBy: { receivedAt: "desc" },
      take: 30,
    }),
    prisma.opportunity.findMany({
      where: { contactId: id, organizationId: orgId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.aIInsight.findMany({
      where: { entityType: "Contact", entityId: id, organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ])

  return NextResponse.json({ data: { ...result.contact, interactions, opportunities, insights } })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const result = await resolveContact(session.user.id, session.user.organizationId, id)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const contact = await prisma.contact.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ data: contact })
}

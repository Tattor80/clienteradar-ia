import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const updateSchema = z.object({
  title:       z.string().max(200).optional(),
  body:        z.string().min(1).optional(),
  status:      z.enum(["draft","scheduled","failed","archived"]).optional(),
  scheduledAt: z.coerce.date().optional(),
  linkUrl:     z.string().url().optional(),
  mediaUrl:    z.string().url().optional(),
  campaignId:  z.string().optional(),
}).strict()

async function resolve(userId: string, orgId: string, id: string) {
  const org = await getOrg(userId, orgId)
  if (!org) return null
  const pub = await prisma.publication.findFirst({ where: { id, organizationId: org.id } })
  return pub ? { org, pub } : null
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const result = await resolve(session.user.id, session.user.organizationId, id)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const [metrics, interactions] = await Promise.all([
    prisma.publicationMetric.findMany({
      where:   { publicationId: id },
      orderBy: { metricDate: "desc" },
    }),
    prisma.interaction.findMany({
      where:   { publicationId: id, organizationId: result.org.id },
      include: { contact: { select: { id: true, name: true } }, analysis: true },
      orderBy: { receivedAt: "desc" },
      take:    20,
    }),
  ])

  return NextResponse.json({ data: { ...result.pub, metrics, interactions } })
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

  const pub = await prisma.publication.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ data: pub })
}

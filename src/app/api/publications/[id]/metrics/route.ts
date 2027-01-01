import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const metricsSchema = z.object({
  impressions:           z.number().int().min(0).default(0),
  reach:                 z.number().int().min(0).default(0),
  likes:                 z.number().int().min(0).default(0),
  comments:              z.number().int().min(0).default(0),
  shares:                z.number().int().min(0).default(0),
  saves:                 z.number().int().min(0).default(0),
  clicks:                z.number().int().min(0).default(0),
  messagesGenerated:     z.number().int().min(0).default(0),
  leadsGenerated:        z.number().int().min(0).default(0),
  opportunitiesGenerated: z.number().int().min(0).default(0),
  revenueAttributed:     z.number().min(0).default(0),
  metricDate:            z.coerce.date().default(() => new Date()),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const pub = await prisma.publication.findFirst({ where: { id, organizationId: org.id } })
  if (!pub) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const parsed = metricsSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const metric = await prisma.publicationMetric.create({
    data: { publicationId: id, ...parsed.data },
  })

  return NextResponse.json({ data: metric }, { status: 201 })
}

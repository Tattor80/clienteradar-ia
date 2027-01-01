import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg, TenantViolation } from "@/lib/tenant"
import { z } from "zod"

const FORMATS    = ["image","video","carousel","reel","story","text","link"] as const
const OBJECTIVES = ["awareness","engagement","leads","sales","retention"] as const
const STATUSES   = ["draft","scheduled"] as const

const createSchema = z.object({
  title:           z.string().max(200).optional(),
  body:            z.string().min(1),
  format:          z.enum(FORMATS).default("text"),
  objective:       z.enum(OBJECTIVES).default("awareness"),
  status:          z.enum(STATUSES).default("draft"),
  scheduledAt:     z.coerce.date().optional(),
  socialAccountId: z.string().optional(),
  campaignId:      z.string().optional(),
  linkUrl:         z.string().url().optional(),
  mediaUrl:        z.string().url().optional(),
}).superRefine((data, ctx) => {
  if (data.status === "scheduled" && !data.socialAccountId) {
    ctx.addIssue({ code: "custom", path: ["socialAccountId"], message: "Selecciona una cuenta social." })
  }
  if (data.status === "scheduled" && (!data.scheduledAt || data.scheduledAt <= new Date())) {
    ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "La fecha debe estar en el futuro." })
  }
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const page     = Math.max(1, Number(searchParams.get("page") ?? 1))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? 50)))

  const [data, total] = await Promise.all([
    prisma.publication.findMany({
      where: { organizationId: org.id },
      include: { metrics: { orderBy: { metricDate: "desc" }, take: 1 }, socialAccount: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.publication.count({ where: { organizationId: org.id } }),
  ])

  return NextResponse.json({ data, total, page, pageSize })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json()
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  // Validate that socialAccountId and campaignId belong to this org
  try {
    if (parsed.data.socialAccountId) {
      const sa = await prisma.socialAccount.findFirst({
        where: { id: parsed.data.socialAccountId, organizationId: org.id },
        select: { id: true },
      })
      if (!sa) throw new TenantViolation("socialAccount", parsed.data.socialAccountId)
    }
    if (parsed.data.campaignId) {
      const camp = await prisma.campaign.findFirst({
        where: { id: parsed.data.campaignId, organizationId: org.id },
        select: { id: true },
      })
      if (!camp) throw new TenantViolation("campaign", parsed.data.campaignId)
    }
  } catch (err) {
    if (err instanceof TenantViolation) {
      return NextResponse.json({ error: "One or more related IDs are invalid" }, { status: 422 })
    }
    throw err
  }

  const pub = await prisma.publication.create({
    data: { ...parsed.data, organizationId: org.id },
  })
  return NextResponse.json({ data: pub }, { status: 201 })
}

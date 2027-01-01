import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const createSchema = z.object({
  name:      z.string().min(1).max(200),
  objective: z.string().max(500).optional(),
  startDate: z.coerce.date().optional(),
  endDate:   z.coerce.date().optional(),
  status:    z.enum(["draft","active","paused","completed"]).default("draft"),
})

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const data = await prisma.campaign.findMany({
    where: { organizationId: org.id },
    include: { _count: { select: { publications: true } } },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ data })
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

  const campaign = await prisma.campaign.create({
    data: { ...parsed.data, organizationId: org.id },
  })
  return NextResponse.json({ data: campaign }, { status: 201 })
}

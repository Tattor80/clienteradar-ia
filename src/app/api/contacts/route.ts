import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const SOCIAL_PLATFORMS = ["instagram","facebook","whatsapp","linkedin","tiktok","twitter","other"] as const

const createSchema = z.object({
  name:           z.string().min(1).max(200),
  company:        z.string().max(200).optional(),
  email:          z.email().optional(),
  phone:          z.string().max(50).optional(),
  sourcePlatform: z.enum(SOCIAL_PLATFORMS).optional(),
  sourceHandle:   z.string().max(100).optional(),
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
    prisma.contact.findMany({
      where: { organizationId: org.id },
      orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.contact.count({ where: { organizationId: org.id } }),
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

  const contact = await prisma.contact.create({
    data: { ...parsed.data, organizationId: org.id },
  })

  return NextResponse.json({ data: contact }, { status: 201 })
}

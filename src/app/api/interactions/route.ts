import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg, assertBelongsToOrg, TenantViolation } from "@/lib/tenant"
import { z } from "zod"

const CHANNELS = ["instagram_dm","instagram_comment","facebook_message","facebook_comment","whatsapp","linkedin_message","linkedin_comment","tiktok_comment","email","manual"] as const
const TYPES    = ["message","comment","mention","reaction","email","manual_note"] as const

const createSchema = z.object({
  contactId:       z.string().optional(),
  publicationId:   z.string().optional(),
  socialAccountId: z.string().optional(),
  channel:         z.enum(CHANNELS),
  type:            z.enum(TYPES).default("message"),
  content:         z.string().min(1),
  direction:       z.enum(["inbound", "outbound"]).default("inbound"),
  externalId:      z.string().optional(),
  receivedAt:      z.coerce.date().optional(),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const unhandledOnly = searchParams.get("unhandled") === "true"
  const page     = Math.max(1, Number(searchParams.get("page") ?? 1))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? 50)))

  const where = {
    organizationId: org.id,
    ...(unhandledOnly ? { handledAt: null, direction: "inbound" as const } : {}),
  }

  const [data, total] = await Promise.all([
    prisma.interaction.findMany({
      where,
      include: { contact: true, analysis: true },
      orderBy: { receivedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.interaction.count({ where }),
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

  try {
    await assertBelongsToOrg(org.id, {
      contactId:       parsed.data.contactId,
      publicationId:   parsed.data.publicationId,
      socialAccountId: parsed.data.socialAccountId,
    })
  } catch (err) {
    if (err instanceof TenantViolation) {
      return NextResponse.json({ error: "One or more related IDs are invalid" }, { status: 422 })
    }
    throw err
  }

  const interaction = await prisma.interaction.create({
    data: { ...parsed.data, organizationId: org.id },
  })

  return NextResponse.json({ data: interaction }, { status: 201 })
}

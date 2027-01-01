import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg, assertBelongsToOrg, TenantViolation } from "@/lib/tenant"
import { z } from "zod"

const SOCIAL_PLATFORMS = ["instagram","facebook","whatsapp","linkedin","tiktok","twitter","other"] as const

const createSchema = z.object({
  contactId:           z.string(),
  title:               z.string().min(1),
  serviceInterest:     z.string().optional(),
  valueEstimated:      z.number().positive().optional(),
  sourcePublicationId: z.string().optional(),
  sourcePlatform:      z.enum(SOCIAL_PLATFORMS).optional(),
})

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const data = await prisma.opportunity.findMany({
    where: { organizationId: org.id },
    include: { contact: true, owner: { select: { id: true, name: true } } },
    orderBy: { updatedAt: "desc" },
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

  try {
    await assertBelongsToOrg(org.id, {
      contactId:     parsed.data.contactId,
      publicationId: parsed.data.sourcePublicationId,
    })
  } catch (err) {
    if (err instanceof TenantViolation) {
      return NextResponse.json({ error: "One or more related IDs are invalid" }, { status: 422 })
    }
    throw err
  }

  const opportunity = await prisma.opportunity.create({
    data: {
      ...parsed.data,
      organizationId: org.id,
      ownerId:        session.user.id,
    },
  })

  return NextResponse.json({ data: opportunity }, { status: 201 })
}

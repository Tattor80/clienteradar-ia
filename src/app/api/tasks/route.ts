import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg, assertBelongsToOrg, TenantViolation } from "@/lib/tenant"
import { z } from "zod"

const createSchema = z.object({
  title:         z.string().min(1).max(200),
  description:   z.string().max(1000).optional(),
  contactId:     z.string().optional(),
  opportunityId: z.string().optional(),
  dueAt:         z.coerce.date().optional(),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get("status") ?? undefined

  const data = await prisma.task.findMany({
    where: {
      organizationId: org.id,
      ...(status ? { status: status as never } : {}),
    },
    include: {
      contact:     { select: { id: true, name: true } },
      opportunity: { select: { id: true, title: true } },
    },
    orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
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
      publicationId: undefined,
    })
    if (parsed.data.opportunityId) {
      const opp = await prisma.opportunity.findFirst({
        where: { id: parsed.data.opportunityId, organizationId: org.id },
      })
      if (!opp) throw new TenantViolation("opportunity", parsed.data.opportunityId)
    }
  } catch (err) {
    if (err instanceof TenantViolation) {
      return NextResponse.json({ error: "One or more related IDs are invalid" }, { status: 422 })
    }
    throw err
  }

  const task = await prisma.task.create({
    data: {
      ...parsed.data,
      organizationId: org.id,
      ownerId: session.user.id,
    },
  })
  return NextResponse.json({ data: task }, { status: 201 })
}

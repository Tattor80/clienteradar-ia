import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const updateSchema = z.object({
  name:   z.string().min(2).max(100).optional(),
  sector: z.string().max(100).optional(),
}).strict()

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const org = await getOrg(session.user.id, id)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const members = await prisma.membership.findMany({
    where: { organizationId: id },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  })

  return NextResponse.json({ data: { ...org, members } })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const org = await getOrg(session.user.id, id)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  // Only owner/admin can update org
  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: id } },
  })
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
  }

  const body = await req.json()
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const updated = await prisma.organization.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ data: updated })
}

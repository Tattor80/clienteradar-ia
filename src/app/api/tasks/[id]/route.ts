import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const updateSchema = z.object({
  title:       z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  dueAt:       z.coerce.date().optional(),
  status:      z.enum(["pending","in_progress","completed","cancelled"]).optional(),
}).strict()

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const task = await prisma.task.findFirst({ where: { id, organizationId: org.id } })
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const updated = await prisma.task.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ data: updated })
}

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const schema = z.object({ templateId: z.string() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: orgId } = await params
  const org = await getOrg(session.user.id, orgId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: orgId } },
  })
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
  }

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const template = await prisma.sectorTemplate.findFirst({
    where: { id: parsed.data.templateId },
  })
  if (!template) return NextResponse.json({ error: "Template not found" }, { status: 404 })

  // Update org sector
  await prisma.organization.update({
    where: { id: orgId },
    data: { sector: template.sector },
  })

  return NextResponse.json({ data: { applied: template.name, sector: template.sector } })
}

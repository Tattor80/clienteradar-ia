import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { recalculateContactScore } from "@/services/scoring.service"

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const contact = await prisma.contact.findFirst({ where: { id, organizationId: org.id } })
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const score = await recalculateContactScore(id, org.id)
  return NextResponse.json({ data: { score } })
}

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { randomBytes } from "crypto"

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

  const secret = `crwh_${randomBytes(24).toString("hex")}`
  await prisma.organization.update({ where: { id: orgId }, data: { webhookSecret: secret } })

  return NextResponse.json({ data: { secret } })
}

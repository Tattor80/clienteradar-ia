import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { prisma } from "@/lib/prisma"

async function requireOwnerAdmin(userId: string, orgId: string) {
  const membership = await prisma.membership.findFirst({
    where: { userId, organizationId: orgId, role: { in: ["owner", "admin"] } },
  })
  return !!membership
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const canEdit = await requireOwnerAdmin(session!.user.id, org.id)
  if (!canEdit) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params

  const account = await prisma.socialAccount.findFirst({
    where: { id, organizationId: org.id },
  })
  if (!account) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await prisma.socialAccount.delete({ where: { id } })
  return new Response(null, { status: 204 })
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const canEdit = await requireOwnerAdmin(session!.user.id, org.id)
  if (!canEdit) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const account = await prisma.socialAccount.findFirst({
    where: { id, organizationId: org.id },
  })
  if (!account) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const updated = await prisma.socialAccount.update({
    where: { id },
    data: {
      ...(body.status && { status: body.status }),
      ...(body.displayName && { displayName: body.displayName }),
    },
    select: { id: true, platform: true, handle: true, displayName: true, status: true },
  })

  return NextResponse.json({ data: updated })
}

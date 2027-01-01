import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const interaction = await prisma.interaction.findFirst({ where: { id, organizationId: org.id } })
  if (!interaction) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()

  // Only allow marking handled for now; expand as needed
  if (body.action === "mark_handled") {
    const updated = await prisma.interaction.update({
      where: { id },
      data: { handledAt: new Date() },
    })
    return NextResponse.json({ data: updated })
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 422 })
}

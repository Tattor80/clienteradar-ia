import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const interaction = await prisma.interaction.findFirst({
    where: { id, organizationId: org.id },
    include: { analysis: true, contact: true },
  })
  if (!interaction) return NextResponse.json({ error: "Not found" }, { status: 404 })

  // If analysis already has a reply, return it directly (no extra AI call)
  if (interaction.analysis?.suggestedReply) {
    return NextResponse.json({ data: { reply: interaction.analysis.suggestedReply, source: "cached" } })
  }

  // Otherwise trigger analysis first and return whatever it produces
  return NextResponse.json({
    data: { reply: null, source: "none", hint: "Run /analyze first to generate a suggested reply." },
  })
}

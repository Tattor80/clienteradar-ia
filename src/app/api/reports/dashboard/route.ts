import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: null })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const [contacts, activeOpportunities, unhandledMessages, hotLeads, recentInteractions] =
    await Promise.all([
      prisma.contact.count({ where: { organizationId: org.id } }),
      prisma.opportunity.count({ where: { organizationId: org.id, stage: { notIn: ["won", "lost"] } } }),
      prisma.interaction.count({ where: { organizationId: org.id, handledAt: null, direction: "inbound" } }),
      prisma.contact.count({ where: { organizationId: org.id, leadTemperature: "hot" } }),
      prisma.interaction.findMany({
        where: { organizationId: org.id },
        include: { contact: true, analysis: true },
        orderBy: { receivedAt: "desc" },
        take: 5,
      }),
    ])

  return NextResponse.json({
    data: {
      contacts,
      activeOpportunities,
      unhandledMessages,
      hotLeads,
      recentInteractions,
    },
  })
}

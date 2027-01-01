import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const lost = await prisma.opportunity.findMany({
    where: { organizationId: org.id, stage: "lost" },
    include: {
      contact: { select: { id: true, name: true, sourcePlatform: true } },
      sourcePublication: { select: { id: true, title: true, body: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  })

  // Aggregate stats
  const totalLost     = lost.length
  const totalValue    = lost.reduce((s, o) => s + Number(o.valueEstimated ?? 0), 0)
  const byPlatform    = lost.reduce<Record<string, number>>((acc, o) => {
    const k = o.sourcePlatform ?? "unknown"
    acc[k] = (acc[k] ?? 0) + 1
    return acc
  }, {})
  const avgProbability = lost.length
    ? Math.round(lost.reduce((s, o) => s + o.probability, 0) / lost.length)
    : 0

  return NextResponse.json({
    data: { opportunities: lost, stats: { totalLost, totalValue, byPlatform, avgProbability } },
  })
}

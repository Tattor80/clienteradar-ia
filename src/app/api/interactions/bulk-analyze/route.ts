import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

// Analyzes up to 20 unanalyzed inbound interactions per call.
// The client can poll until the count reaches 0.
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const unanalyzed = await prisma.interaction.findMany({
    where: {
      organizationId: org.id,
      direction:      "inbound",
      analysis:       null,
    },
    select: { id: true },
    take: 20,
  })

  if (unanalyzed.length === 0) {
    return NextResponse.json({ data: { processed: 0, remaining: 0 } })
  }

  const origin = req.nextUrl.origin
  let processed = 0
  const errors: string[] = []

  // Sequential to avoid OpenAI rate limits
  for (const { id } of unanalyzed) {
    try {
      const res = await fetch(`${origin}/api/interactions/${id}/analyze`, {
        method:  "POST",
        headers: { "x-internal": "bulk" },
      })
      if (res.ok) processed++
      else errors.push(id)
    } catch {
      errors.push(id)
    }
  }

  const remaining = await prisma.interaction.count({
    where: { organizationId: org.id, direction: "inbound", analysis: null },
  })

  return NextResponse.json({ data: { processed, remaining, errors: errors.length } })
}

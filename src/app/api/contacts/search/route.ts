import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ data: [] })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const q = req.nextUrl.searchParams.get("q")?.trim() ?? ""
  if (q.length < 2) return NextResponse.json({ data: [] })

  const data = await prisma.contact.findMany({
    where: {
      organizationId: org.id,
      OR: [
        { name:          { contains: q, mode: "insensitive" } },
        { email:         { contains: q, mode: "insensitive" } },
        { company:       { contains: q, mode: "insensitive" } },
        { sourceHandle:  { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true, name: true, company: true,
      email: true, sourcePlatform: true, score: true, leadTemperature: true,
    },
    orderBy: [{ score: "desc" }, { name: "asc" }],
    take: 20,
  })

  return NextResponse.json({ data })
}

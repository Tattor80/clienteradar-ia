import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { organization: { select: { id: true, name: true, slug: true, sector: true } } },
    orderBy: { createdAt: "asc" },
  })

  return NextResponse.json({
    data: memberships.map((m) => ({
      ...m.organization,
      role: m.role,
    })),
  })
}

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const PLATFORMS = ["instagram","facebook","whatsapp","linkedin","tiktok","twitter","other"] as const

const rowSchema = z.object({
  name:           z.string().min(1).max(200),
  company:        z.string().max(200).optional(),
  email:          z.email().optional(),
  phone:          z.string().max(50).optional(),
  sourcePlatform: z.enum(PLATFORMS).optional(),
  sourceHandle:   z.string().max(100).optional(),
})

// Max 500 rows per import to prevent abuse
const importSchema = z.array(rowSchema).min(1).max(500)

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json()
  const parsed = importSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  // Use createMany with skipDuplicates for efficiency
  const result = await prisma.contact.createMany({
    data: parsed.data.map((row) => ({ ...row, organizationId: org.id })),
    skipDuplicates: false,
  })

  return NextResponse.json({ data: { created: result.count } }, { status: 201 })
}

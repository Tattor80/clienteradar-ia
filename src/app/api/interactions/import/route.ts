import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const CHANNELS = ["instagram_dm","instagram_comment","facebook_message","facebook_comment",
  "whatsapp","linkedin_message","linkedin_comment","tiktok_comment","email","manual"] as const

const rowSchema = z.object({
  channel:   z.enum(CHANNELS),
  content:   z.string().min(1).max(5000),
  direction: z.enum(["inbound","outbound"]).default("inbound"),
  contactHandle: z.string().max(200).optional(),
  receivedAt:    z.coerce.date().optional(),
})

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

  // Resolve contactIds by handle where possible
  const handles = [...new Set(parsed.data.map((r) => r.contactHandle).filter(Boolean) as string[])]
  const contactMap = new Map<string, string>()

  if (handles.length > 0) {
    const contacts = await prisma.contact.findMany({
      where: { organizationId: org.id, sourceHandle: { in: handles } },
      select: { id: true, sourceHandle: true },
    })
    contacts.forEach((c) => { if (c.sourceHandle) contactMap.set(c.sourceHandle, c.id) })
  }

  const data = parsed.data.map(({ contactHandle, ...row }) => ({
    ...row,
    organizationId: org.id,
    contactId:      contactHandle ? contactMap.get(contactHandle) : undefined,
  }))

  // createMany doesn't support nested/optional fields cleanly — use individual creates
  let created = 0
  for (const row of data) {
    await prisma.interaction.create({ data: row })
    created++
  }

  return NextResponse.json({ data: { created } }, { status: 201 })
}

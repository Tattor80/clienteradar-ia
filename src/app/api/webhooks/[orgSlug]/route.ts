import { after, NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { safeSecretEqual } from "@/lib/request-security"
import { recalculateContactScore } from "@/services/scoring.service"
import { z } from "zod"

const CHANNELS = ["instagram_dm", "instagram_comment", "facebook_message", "facebook_comment",
  "whatsapp","linkedin_message","linkedin_comment","tiktok_comment","email","manual"] as const

const payloadSchema = z.object({
  channel:               z.enum(CHANNELS),
  content:               z.string().min(1).max(5000),
  direction:             z.enum(["inbound","outbound"]).default("inbound"),
  contactHandle:         z.string().max(200).optional(),
  contactName:           z.string().max(200).optional(),
  externalId:            z.string().max(200).optional(),
  conversationExternalId: z.string().max(200).optional(),
  accountExternalId:     z.string().max(200).optional(),
  publicationId:         z.string().max(200).optional(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ orgSlug: string }> }) {
  const authHeader = req.headers.get("authorization") ?? ""
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null
  const { orgSlug } = await params

  const org = await prisma.organization.findUnique({
    where: { slug: orgSlug },
    select: { id: true, webhookSecret: true },
  })
  if (!org || !safeSecretEqual(token, org.webhookSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const parsed = payloadSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })
  const { channel, content, direction, contactHandle, contactName, externalId,
    conversationExternalId, accountExternalId, publicationId } = parsed.data

  const socialAccount = accountExternalId
    ? await prisma.socialAccount.findFirst({
        where: { organizationId: org.id, OR: [{ pageId: accountExternalId }, { externalId: accountExternalId }] },
        select: { id: true },
      })
    : null

  let contactId: string | undefined
  if (contactHandle) {
    const platform = channel === "whatsapp" ? "whatsapp" : channel.split("_")[0] as never
    let contact = await prisma.contact.findFirst({
      where: { organizationId: org.id, sourceHandle: contactHandle, sourcePlatform: platform },
      select: { id: true },
    })
    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          organizationId: org.id,
          name: contactName || contactHandle,
          sourceHandle: contactHandle,
          sourcePlatform: platform,
          lastInteractionAt: new Date(),
        },
        select: { id: true },
      })
    } else {
      await prisma.contact.update({ where: { id: contact.id }, data: { lastInteractionAt: new Date() } })
    }
    contactId = contact.id
  }

  if (externalId) {
    const duplicate = await prisma.interaction.findUnique({
      where: { organizationId_externalId: { organizationId: org.id, externalId } },
      select: { id: true },
    })
    if (duplicate) return NextResponse.json({ data: { id: duplicate.id, duplicate: true } })
  }

  const validPublication = publicationId
    ? await prisma.publication.findFirst({ where: { id: publicationId, organizationId: org.id }, select: { id: true } })
    : null
  const interaction = await prisma.interaction.create({
    data: {
      organizationId: org.id,
      contactId,
      socialAccountId: socialAccount?.id,
      publicationId: validPublication?.id,
      channel,
      content,
      direction,
      externalId,
      conversationExternalId,
      receivedAt: new Date(),
    },
  })

  after(async () => {
    if (direction === "inbound") {
      await fetch(`${req.nextUrl.origin}/api/interactions/${interaction.id}/analyze`, {
        method: "POST",
        headers: { "x-internal-secret": process.env.INTERNAL_API_SECRET ?? "" },
      }).catch(() => null)
    }
    if (contactId) await recalculateContactScore(contactId, org.id).catch(() => null)
  })

  return NextResponse.json({ data: { id: interaction.id } }, { status: 201 })
}

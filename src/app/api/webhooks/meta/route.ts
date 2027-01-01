import { after, type NextRequest, NextResponse } from "next/server"
import { createHmac } from "crypto"
import { prisma } from "@/lib/prisma"
import { safeSecretEqual } from "@/lib/request-security"
import type { InteractionChannel } from "@/types"

export const runtime = "nodejs"

export function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const valid = searchParams.get("hub.mode") === "subscribe" &&
    safeSecretEqual(searchParams.get("hub.verify_token"), process.env.META_WEBHOOK_VERIFY_TOKEN)
  const challenge = searchParams.get("hub.challenge")
  return valid && challenge ? new Response(challenge, { status: 200 }) : new Response("Forbidden", { status: 403 })
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const signature = req.headers.get("x-hub-signature-256")
  const appSecret = process.env.META_APP_SECRET
  if (!appSecret) return new Response("Meta webhook is not configured", { status: 503 })

  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`
  if (!safeSecretEqual(signature, expected)) return new Response("Forbidden", { status: 403 })

  let payload: MetaWebhookPayload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  after(async () => {
    await processMetaEvents(payload, req.nextUrl.origin).catch((error) => {
      console.error("Error procesando eventos de Meta", error)
    })
  })
  return NextResponse.json({ ok: true })
}

async function processMetaEvents(payload: MetaWebhookPayload, origin: string) {
  for (const entry of payload.entry ?? []) {
    for (const msg of entry.messaging ?? []) {
      if (!msg.message?.text || !msg.message.mid || msg.message.is_echo) continue
      await ingestInteraction({
        externalId: msg.message.mid,
        accountId: entry.id,
        senderHandle: msg.sender.id,
        content: msg.message.text,
        channel: payload.object === "instagram" ? "instagram_dm" : "facebook_message",
        conversationExternalId: msg.sender.id,
        timestamp: msg.timestamp,
      }, origin)
    }

    for (const change of entry.changes ?? []) {
      if (change.field !== "comments" && change.field !== "feed") continue
      const value = change.value
      if (!value?.text || !value.id) continue
      await ingestInteraction({
        externalId: value.id,
        accountId: entry.id,
        senderHandle: value.from?.username ?? value.from?.id ?? "unknown",
        content: value.text,
        channel: payload.object === "instagram" ? "instagram_comment" : "facebook_comment",
        publicationExternalId: value.media?.id ?? value.post_id,
        timestamp: value.timestamp,
      }, origin)
    }
  }
}

async function ingestInteraction(data: {
  externalId: string
  accountId: string
  senderHandle: string
  content: string
  channel: InteractionChannel
  conversationExternalId?: string
  publicationExternalId?: string
  timestamp?: number
}, origin: string) {
  const socialAccount = await prisma.socialAccount.findFirst({
    where: { OR: [{ pageId: data.accountId }, { externalId: data.accountId }] },
    select: { id: true, organizationId: true },
  })
  if (!socialAccount) return
  const { id: socialAccountId, organizationId } = socialAccount

  const duplicate = await prisma.interaction.findUnique({
    where: { organizationId_externalId: { organizationId, externalId: data.externalId } },
    select: { id: true },
  })
  if (duplicate) return

  const sourcePlatform = data.channel.startsWith("instagram") ? "instagram" : "facebook"
  let contactId: string | undefined
  if (data.senderHandle !== "unknown") {
    const existing = await prisma.contact.findFirst({
      where: { organizationId, sourceHandle: data.senderHandle, sourcePlatform },
      select: { id: true },
    })
    const contact = existing ?? await prisma.contact.create({
      data: {
        organizationId,
        name: data.senderHandle,
        sourceHandle: data.senderHandle,
        sourcePlatform,
        lastInteractionAt: new Date(),
      },
      select: { id: true },
    })
    contactId = contact.id
    if (existing) {
      await prisma.contact.update({ where: { id: existing.id }, data: { lastInteractionAt: new Date() } })
    }
  }

  const publication = data.publicationExternalId
    ? await prisma.publication.findFirst({
        where: { organizationId, externalId: data.publicationExternalId },
        select: { id: true },
      })
    : null
  const interaction = await prisma.interaction.create({
    data: {
      organizationId,
      contactId,
      socialAccountId,
      publicationId: publication?.id,
      channel: data.channel,
      content: data.content,
      direction: "inbound",
      externalId: data.externalId,
      conversationExternalId: data.conversationExternalId,
      receivedAt: metaDate(data.timestamp),
    },
    select: { id: true },
  })

  await fetch(`${origin}/api/interactions/${interaction.id}/analyze`, {
    method: "POST",
    headers: { "x-internal-secret": process.env.INTERNAL_API_SECRET ?? "" },
  }).catch(() => null)
}

function metaDate(timestamp: number | undefined) {
  if (!timestamp) return new Date()
  return new Date(timestamp > 10_000_000_000 ? timestamp : timestamp * 1000)
}

type MetaWebhookPayload = {
  object: "page" | "instagram"
  entry: Array<{
    id: string
    messaging?: Array<{
      sender: { id: string }
      timestamp?: number
      message?: { mid?: string; text?: string; is_echo?: boolean }
    }>
    changes?: Array<{
      field: string
      value?: {
        id?: string
        from?: { id?: string; username?: string }
        text?: string
        timestamp?: number
        post_id?: string
        media?: { id?: string }
      }
    }>
  }>
}

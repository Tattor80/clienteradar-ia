import { prisma } from "@/lib/prisma"
import { decryptSecret } from "@/lib/secrets"
import { replyToMetaComment, sendMetaMessage } from "@/services/meta.service"

function chatwootBaseUrl(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null
  const value = (metadata as Record<string, unknown>).chatwootBaseUrl
  return typeof value === "string" && value.startsWith("https://") ? value.replace(/\/+$/, "") : null
}

async function chatwootReply(conversationId: string, content: string, account: {
  pageId: string | null
  accessToken: string | null
  metadata: unknown
}) {
  const baseUrl = chatwootBaseUrl(account.metadata)
  if (!baseUrl || !account.pageId || !account.accessToken) {
    throw new Error("La cuenta de WhatsApp necesita URL, ID de cuenta y token de Chatwoot.")
  }
  const token = decryptSecret(account.accessToken)
  const res = await fetch(
    `${baseUrl}/api/v1/accounts/${encodeURIComponent(account.pageId)}/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", api_access_token: token },
      body: JSON.stringify({ content, message_type: "outgoing" }),
      signal: AbortSignal.timeout(20_000),
    },
  )
  const data = await res.json().catch(() => ({})) as { id?: string | number; message?: string }
  if (!res.ok) throw new Error(data.message ?? `Chatwoot devolvió HTTP ${res.status}.`)
  return data.id ? `chatwoot:${data.id}` : null
}

export async function replyToInteraction(id: string, organizationId: string, content: string) {
  const interaction = await prisma.interaction.findFirst({
    where: { id, organizationId, direction: "inbound" },
    include: { contact: true, socialAccount: true },
  })
  if (!interaction) throw new Error("Interacción no encontrada.")
  if (!interaction.socialAccount) throw new Error("La interacción no tiene una cuenta conectada para responder.")

  const account = interaction.socialAccount
  if (!account.accessToken) throw new Error("La cuenta social no tiene credenciales. Vuelve a conectarla.")
  const accessToken = decryptSecret(account.accessToken)
  let externalId: string | null = null

  if (interaction.channel === "instagram_dm" || interaction.channel === "facebook_message") {
    const pageId = account.pageId ?? account.externalId
    const recipientId = interaction.contact?.sourceHandle
    if (!pageId || !recipientId) throw new Error("Faltan el identificador de página o del destinatario.")
    externalId = await sendMetaMessage(pageId, recipientId, content, accessToken)
  } else if (interaction.channel === "instagram_comment" || interaction.channel === "facebook_comment") {
    if (!interaction.externalId) throw new Error("El comentario no tiene un identificador externo para responder.")
    externalId = await replyToMetaComment(interaction.externalId, content, accessToken)
  } else if (interaction.channel === "whatsapp") {
    if (!interaction.conversationExternalId) throw new Error("El mensaje no tiene una conversación de Chatwoot asociada.")
    externalId = await chatwootReply(interaction.conversationExternalId, content, account)
  } else {
    throw new Error("Este canal todavía no admite respuestas directas desde ClienteRadar.")
  }

  const now = new Date()
  const reply = await prisma.interaction.create({
    data: {
      organizationId,
      contactId: interaction.contactId,
      publicationId: interaction.publicationId,
      socialAccountId: interaction.socialAccountId,
      channel: interaction.channel,
      type: interaction.type,
      content,
      direction: "outbound",
      externalId,
      conversationExternalId: interaction.conversationExternalId,
      handledAt: now,
      receivedAt: now,
    },
  })
  await prisma.interaction.update({ where: { id: interaction.id }, data: { handledAt: now } })
  return reply
}

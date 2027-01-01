import { afterEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    interaction: {
      findFirst: db.findFirst,
      create: db.create,
      update: db.update,
    },
  },
}))

import { replyToInteraction } from "@/services/reply.service"

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe("respuestas de WhatsApp", () => {
  it("envía por Chatwoot y registra la respuesta para deduplicar el webhook", async () => {
    db.findFirst.mockResolvedValue({
      id: "interaction-1",
      organizationId: "org-1",
      contactId: "contact-1",
      publicationId: null,
      socialAccountId: "account-1",
      channel: "whatsapp",
      type: "message",
      conversationExternalId: "44",
      contact: { id: "contact-1" },
      socialAccount: {
        pageId: "1",
        accessToken: "token-chatwoot",
        metadata: { chatwootBaseUrl: "https://chatwoot.ejemplo.com/" },
      },
    })
    db.create.mockResolvedValue({ id: "reply-1" })
    db.update.mockResolvedValue({ id: "interaction-1" })
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 91 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }))
    vi.stubGlobal("fetch", fetchMock)

    await replyToInteraction("interaction-1", "org-1", "Te llamamos en diez minutos")

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://chatwoot.ejemplo.com/api/v1/accounts/1/conversations/44/messages",
    )
    expect(fetchMock.mock.calls[0][1].headers.api_access_token).toBe("token-chatwoot")
    expect(db.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ direction: "outbound", externalId: "chatwoot:91" }),
    }))
    expect(db.update).toHaveBeenCalledWith({
      where: { id: "interaction-1" },
      data: { handledAt: expect.any(Date) },
    })
  })
})

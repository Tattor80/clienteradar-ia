import { afterEach, describe, expect, it, vi } from "vitest"
import { publishToMeta, sendMetaMessage } from "@/services/meta.service"

const account = { platform: "facebook", externalId: "page-1", pageId: "page-1" }
const publication = { body: "Hola", format: "text", linkUrl: null, mediaUrl: null }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } })
}

afterEach(() => vi.unstubAllGlobals())

describe("integración Meta", () => {
  it("publica texto en Facebook y conserva el enlace devuelto", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ post_id: "post-1" }))
      .mockResolvedValueOnce(json({ permalink_url: "https://facebook.com/post-1" }))
    vi.stubGlobal("fetch", fetchMock)

    const result = await publishToMeta(account, publication, "token")

    expect(result).toEqual({ externalId: "post-1", url: "https://facebook.com/post-1" })
    const [, init] = fetchMock.mock.calls[0]
    expect(init.body.get("message")).toBe("Hola")
    expect(init.body.get("access_token")).toBe("token")
  })

  it("crea y publica un contenedor de imagen en Instagram", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ id: "container-1" }))
      .mockResolvedValueOnce(json({ id: "ig-post-1" }))
      .mockResolvedValueOnce(json({ permalink: "https://instagram.com/p/ig-post-1" }))
    vi.stubGlobal("fetch", fetchMock)

    const result = await publishToMeta(
      { platform: "instagram", externalId: "ig-1", pageId: "page-1" },
      { ...publication, format: "image", mediaUrl: "https://cdn.ejemplo.com/imagen.jpg" },
      "token",
    )

    expect(result.externalId).toBe("ig-post-1")
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][1].body.get("creation_id")).toBe("container-1")
  })

  it("no simula éxito cuando el formato no está soportado", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    await expect(publishToMeta(account, { ...publication, format: "carousel" }, "token"))
      .rejects.toThrow("Facebook admite")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("envía una respuesta a un mensaje privado", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ message_id: "message-1" }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendMetaMessage("page-1", "user-1", "Gracias por escribir", "token"))
      .resolves.toBe("message-1")
    const body = fetchMock.mock.calls[0][1].body
    expect(JSON.parse(body.get("recipient"))).toEqual({ id: "user-1" })
    expect(JSON.parse(body.get("message"))).toEqual({ text: "Gracias por escribir" })
  })
})

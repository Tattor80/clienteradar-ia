export class MetaIntegrationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "MetaIntegrationError"
  }
}

type MetaAccount = {
  platform: string
  externalId: string | null
  pageId: string | null
}

type MetaPublication = {
  body: string
  format: string
  linkUrl: string | null
  mediaUrl: string | null
}

type GraphPayload = {
  id?: string
  post_id?: string
  message_id?: string
  creation_id?: string
  status_code?: string
  permalink?: string
  permalink_url?: string
  error?: { message?: string }
}

function graphUrl(path: string) {
  const version = (process.env.META_GRAPH_VERSION ?? "v21.0").replace(/^\/+|\/+$/g, "")
  return `https://graph.facebook.com/${version}/${path.replace(/^\/+/, "")}`
}

async function readGraphResponse(res: Response): Promise<GraphPayload> {
  const data = await res.json().catch(() => ({})) as GraphPayload
  if (!res.ok || data.error) {
    throw new MetaIntegrationError(data.error?.message ?? `Meta devolvió HTTP ${res.status}.`)
  }
  return data
}

async function graphPost(path: string, accessToken: string, fields: Record<string, string>) {
  const body = new URLSearchParams({ ...fields, access_token: accessToken })
  const res = await fetch(graphUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(20_000),
  })
  return readGraphResponse(res)
}

async function graphGet(path: string, accessToken: string, fields: string) {
  const query = new URLSearchParams({ fields, access_token: accessToken })
  const res = await fetch(`${graphUrl(path)}?${query}`, { signal: AbortSignal.timeout(15_000) })
  return readGraphResponse(res)
}

function requiredMedia(publication: MetaPublication) {
  if (!publication.mediaUrl) {
    throw new MetaIntegrationError("Este formato necesita una URL pública de imagen o vídeo.")
  }
  return publication.mediaUrl
}

async function publishFacebook(account: MetaAccount, publication: MetaPublication, accessToken: string) {
  const pageId = account.pageId ?? account.externalId
  if (!pageId) throw new MetaIntegrationError("La cuenta de Facebook no tiene un identificador de página.")

  let result: GraphPayload
  if (publication.format === "text" || publication.format === "link") {
    if (publication.format === "link" && !publication.linkUrl) {
      throw new MetaIntegrationError("Una publicación de enlace necesita una URL de destino.")
    }
    result = await graphPost(`${pageId}/feed`, accessToken, {
      message: publication.body,
      ...(publication.linkUrl ? { link: publication.linkUrl } : {}),
    })
  } else if (publication.format === "image") {
    result = await graphPost(`${pageId}/photos`, accessToken, {
      url: requiredMedia(publication),
      caption: publication.body,
    })
  } else if (publication.format === "video") {
    result = await graphPost(`${pageId}/videos`, accessToken, {
      file_url: requiredMedia(publication),
      description: publication.body,
    })
  } else {
    throw new MetaIntegrationError("Facebook admite texto, enlace, imagen y vídeo en esta primera versión.")
  }

  const externalId = result.post_id ?? result.id
  if (!externalId) throw new MetaIntegrationError("Meta no devolvió el identificador de la publicación.")
  const permalink = await graphGet(externalId, accessToken, "permalink_url").catch(() => null)
  return { externalId, url: permalink?.permalink_url ?? null }
}

async function waitForInstagramContainer(containerId: string, accessToken: string) {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const status = await graphGet(containerId, accessToken, "status_code")
    if (status.status_code === "FINISHED") return
    if (status.status_code === "ERROR" || status.status_code === "EXPIRED") {
      throw new MetaIntegrationError("Instagram no pudo procesar el contenido multimedia.")
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000))
  }
  throw new MetaIntegrationError("Instagram tardó demasiado en procesar el contenido. Revisa el estado antes de reintentar.")
}

async function publishInstagram(account: MetaAccount, publication: MetaPublication, accessToken: string) {
  const instagramId = account.externalId
  if (!instagramId) throw new MetaIntegrationError("La cuenta de Instagram no tiene un identificador profesional.")

  let fields: Record<string, string>
  let waitForMedia = false
  if (publication.format === "image") {
    fields = { image_url: requiredMedia(publication), caption: publication.body }
  } else if (publication.format === "reel" || publication.format === "video") {
    fields = {
      video_url: requiredMedia(publication),
      caption: publication.body,
      ...(publication.format === "reel" ? { media_type: "REELS" } : {}),
    }
    waitForMedia = true
  } else if (publication.format === "story") {
    fields = { image_url: requiredMedia(publication), media_type: "STORIES" }
  } else {
    throw new MetaIntegrationError("Instagram admite imagen, vídeo, reel e historia de imagen en esta primera versión.")
  }

  const container = await graphPost(`${instagramId}/media`, accessToken, fields)
  if (!container.id) throw new MetaIntegrationError("Instagram no creó el contenedor de contenido.")
  if (waitForMedia) await waitForInstagramContainer(container.id, accessToken)

  const published = await graphPost(`${instagramId}/media_publish`, accessToken, { creation_id: container.id })
  if (!published.id) throw new MetaIntegrationError("Instagram no devolvió el identificador de la publicación.")
  const permalink = await graphGet(published.id, accessToken, "permalink").catch(() => null)
  return { externalId: published.id, url: permalink?.permalink ?? null }
}

export function publishToMeta(account: MetaAccount, publication: MetaPublication, accessToken: string) {
  if (account.platform === "facebook") return publishFacebook(account, publication, accessToken)
  if (account.platform === "instagram") return publishInstagram(account, publication, accessToken)
  throw new MetaIntegrationError("La cuenta seleccionada no pertenece a Facebook o Instagram.")
}

export async function sendMetaMessage(pageId: string, recipientId: string, content: string, accessToken: string) {
  const result = await graphPost(`${pageId}/messages`, accessToken, {
    recipient: JSON.stringify({ id: recipientId }),
    messaging_type: "RESPONSE",
    message: JSON.stringify({ text: content }),
  })
  return result.message_id ?? result.id ?? null
}

export async function replyToMetaComment(commentId: string, content: string, accessToken: string) {
  const result = await graphPost(`${commentId}/comments`, accessToken, { message: content })
  return result.id ?? null
}

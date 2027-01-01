import { prisma } from "@/lib/prisma"
import { decryptSecret } from "@/lib/secrets"
import { publishToMeta } from "@/services/meta.service"

const PUBLISHABLE_STATUSES = ["draft", "scheduled", "failed"] as const

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo completar la publicación."
}

export async function publishPublication(id: string, organizationId: string) {
  const publication = await prisma.publication.findFirst({
    where: { id, organizationId },
    include: { socialAccount: true },
  })
  if (!publication) throw new Error("Publicación no encontrada.")
  if (!publication.socialAccount) throw new Error("Selecciona una cuenta social antes de publicar.")
  if (!PUBLISHABLE_STATUSES.includes(publication.status as typeof PUBLISHABLE_STATUSES[number])) {
    throw new Error("La publicación ya está publicada, archivada o en proceso.")
  }

  const claimed = await prisma.publication.updateMany({
    where: { id, organizationId, status: { in: [...PUBLISHABLE_STATUSES] } },
    data: { status: "publishing", lastError: null, publishAttempts: { increment: 1 } },
  })
  if (claimed.count !== 1) throw new Error("Otro proceso está publicando este contenido.")

  try {
    if (!publication.socialAccount.accessToken) {
      throw new Error("La cuenta social no tiene credenciales. Vuelve a conectarla.")
    }
    const accessToken = decryptSecret(publication.socialAccount.accessToken)
    const result = await publishToMeta(publication.socialAccount, publication, accessToken)
    return await prisma.publication.update({
      where: { id },
      data: {
        status: "published",
        publishedAt: new Date(),
        externalId: result.externalId,
        url: result.url,
        lastError: null,
      },
    })
  } catch (error) {
    const message = errorMessage(error).slice(0, 1000)
    await prisma.publication.update({ where: { id }, data: { status: "failed", lastError: message } })
    throw new Error(message)
  }
}

export async function publishDuePublications(limit = 25) {
  const due = await prisma.publication.findMany({
    where: { status: "scheduled", scheduledAt: { lte: new Date() } },
    select: { id: true, organizationId: true },
    orderBy: { scheduledAt: "asc" },
    take: limit,
  })

  let published = 0
  const failures: Array<{ id: string; error: string }> = []
  for (const publication of due) {
    try {
      await publishPublication(publication.id, publication.organizationId)
      published += 1
    } catch (error) {
      failures.push({ id: publication.id, error: errorMessage(error) })
    }
  }
  return { processed: due.length, published, failed: failures.length, failures }
}

import { prisma } from "@/lib/prisma"
import type { Intent, Urgency } from "@/types"

const SCORE_WEIGHTS = {
  intent: {
    purchase_interest: 30,
    price_inquiry: 20,
    referral: 15,
    compliment: 5,
    general_question: 5,
    support_request: 3,
    complaint: -5,
    spam: -10,
    unknown: 0,
  } satisfies Record<Intent, number>,
  urgency: {
    high: 20,
    medium: 10,
    low: 0,
  } satisfies Record<Urgency, number>,
  buyingSignal: 25,
  recentInteraction: 10,
}

/**
 * Recalculates the lead score for a contact.
 * organizationId is required so this service can be safely called
 * from any context without relying on caller-side authorization.
 */
export async function recalculateContactScore(
  contactId: string,
  organizationId: string,
): Promise<number> {
  // Verify contact belongs to org before touching any data
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, organizationId },
    select: { id: true },
  })
  if (!contact) return 0

  const interactions = await prisma.interaction.findMany({
    where: { contactId, organizationId },
    include: { analysis: true },
    orderBy: { receivedAt: "desc" },
    take: 20,
  })

  let score = 0

  for (const interaction of interactions) {
    const analysis = interaction.analysis
    if (!analysis) continue

    score += SCORE_WEIGHTS.intent[analysis.intent] ?? 0
    score += SCORE_WEIGHTS.urgency[analysis.urgency] ?? 0
    if (analysis.buyingSignal) score += SCORE_WEIGHTS.buyingSignal
  }

  // Recency boost: latest interaction in last 7 days
  if (interactions[0]) {
    const daysSince = (Date.now() - interactions[0].receivedAt.getTime()) / 86_400_000
    if (daysSince <= 7) score += SCORE_WEIGHTS.recentInteraction
  }

  const finalScore = Math.max(0, Math.min(100, score))

  await prisma.contact.update({
    where: { id: contactId },
    data: {
      score: finalScore,
      leadTemperature: finalScore >= 60 ? "hot" : finalScore >= 30 ? "warm" : "cold",
    },
  })

  return finalScore
}

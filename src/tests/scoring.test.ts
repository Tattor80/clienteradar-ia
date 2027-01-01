import { describe, it, expect, vi } from 'vitest'
import { recalculateContactScore } from '@/services/scoring.service'

// ─── Prisma mock ────────────────────────────────────────────────────────────

const mockContactFindFirst = vi.fn()
const mockContactUpdate = vi.fn()
const mockInteractionFindMany = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {
    contact: {
      findFirst: (...args: unknown[]) => mockContactFindFirst(...args),
      update: (...args: unknown[]) => mockContactUpdate(...args),
    },
    interaction: {
      findMany: (...args: unknown[]) => mockInteractionFindMany(...args),
    },
  },
}))

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ORG = 'org-1'
const CONTACT = 'contact-1'

function makeInteraction(
  intent: string,
  urgency: string,
  buyingSignal: boolean,
  daysAgo = 3
) {
  return {
    id: Math.random().toString(),
    contactId: CONTACT,
    organizationId: ORG,
    receivedAt: new Date(Date.now() - daysAgo * 86_400_000),
    analysis: { intent, urgency, buyingSignal },
  }
}

function setup(interactions: ReturnType<typeof makeInteraction>[]) {
  mockContactFindFirst.mockResolvedValue({ id: CONTACT })
  mockContactUpdate.mockResolvedValue({})
  mockInteractionFindMany.mockResolvedValue(interactions)
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('recalculateContactScore', () => {
  describe('security — cross-org isolation', () => {
    it('returns 0 and does not update if contact is not in org', async () => {
      mockContactFindFirst.mockResolvedValue(null)

      const score = await recalculateContactScore(CONTACT, 'wrong-org')

      expect(score).toBe(0)
      expect(mockContactUpdate).not.toHaveBeenCalled()
    })
  })

  describe('intent weights', () => {
    it.each([
      ['purchase_interest', 30],
      ['price_inquiry', 20],
      ['referral', 15],
      ['compliment', 5],
      ['general_question', 5],
      ['support_request', 3],
      ['unknown', 0],
    ])('%s intent → correct base score', async (intent, expectedBase) => {
      // no recency: interaction is 10 days old so no +10 bonus
      setup([makeInteraction(intent, 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(expectedBase)
    })

    it('complaint intent clamps to 0 (not negative)', async () => {
      setup([makeInteraction('complaint', 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })

    it('spam intent clamps to 0', async () => {
      setup([makeInteraction('spam', 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })
  })

  describe('urgency weights', () => {
    it('high urgency adds 20', async () => {
      setup([makeInteraction('unknown', 'high', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(20)
    })

    it('medium urgency adds 10', async () => {
      setup([makeInteraction('unknown', 'medium', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(10)
    })

    it('low urgency adds 0', async () => {
      setup([makeInteraction('unknown', 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })
  })

  describe('buying signal', () => {
    it('adds 25 when buying signal is true', async () => {
      setup([makeInteraction('unknown', 'low', true, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(25)
    })

    it('does not add bonus when buying signal is false', async () => {
      setup([makeInteraction('unknown', 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })
  })

  describe('recency bonus', () => {
    it('adds +10 when most recent interaction is ≤7 days ago', async () => {
      setup([makeInteraction('unknown', 'low', false, 3)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(10)
    })

    it('does not add bonus when most recent interaction is >7 days ago', async () => {
      setup([makeInteraction('unknown', 'low', false, 10)])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })

    it('no bonus when there are no interactions', async () => {
      setup([])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })
  })

  describe('score clamping', () => {
    it('clamps at 100 for multiple high-value interactions', async () => {
      // 4× purchase_interest (30) + buying_signal (25) + high (20) = 300 → clamped to 100
      const interactions = Array.from({ length: 4 }, () =>
        makeInteraction('purchase_interest', 'high', true, 10)
      )
      setup(interactions)

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(100)
    })

    it('never goes below 0', async () => {
      const interactions = Array.from({ length: 5 }, () =>
        makeInteraction('spam', 'low', false, 10)
      )
      setup(interactions)

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(0)
    })
  })

  describe('multiple interactions sum correctly', () => {
    it('sums scores across interactions without recency', async () => {
      setup([
        makeInteraction('price_inquiry', 'low', false, 10), // +20
        makeInteraction('referral', 'low', false, 10),      // +15
      ])

      const score = await recalculateContactScore(CONTACT, ORG)

      expect(score).toBe(35)
    })
  })

  describe('lead temperature assignment', () => {
    it('assigns hot (≥60)', async () => {
      // purchase_interest(30) + buyingSignal(25) + recent(10) = 65
      setup([makeInteraction('purchase_interest', 'low', true, 3)])

      await recalculateContactScore(CONTACT, ORG)

      expect(mockContactUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ leadTemperature: 'hot' }),
        })
      )
    })

    it('assigns warm (30–59)', async () => {
      // price_inquiry(20) + recency(10) = 30
      setup([makeInteraction('price_inquiry', 'low', false, 3)])

      await recalculateContactScore(CONTACT, ORG)

      expect(mockContactUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ leadTemperature: 'warm' }),
        })
      )
    })

    it('assigns cold (<30)', async () => {
      // general_question(5) + no recency(10 days old) = 5
      setup([makeInteraction('general_question', 'low', false, 10)])

      await recalculateContactScore(CONTACT, ORG)

      expect(mockContactUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ leadTemperature: 'cold' }),
        })
      )
    })
  })
})

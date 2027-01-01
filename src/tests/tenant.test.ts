import { describe, it, expect, vi } from 'vitest'
import { assertBelongsToOrg, getOrg, TenantViolation } from '@/lib/tenant'

// ─── Prisma mock ─────────────────────────────────────────────────────────────

const mockContactFindFirst = vi.fn()
const mockPublicationFindFirst = vi.fn()
const mockSocialAccountFindFirst = vi.fn()
const mockOrgFindFirst = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {
    contact: { findFirst: (...a: unknown[]) => mockContactFindFirst(...a) },
    publication: { findFirst: (...a: unknown[]) => mockPublicationFindFirst(...a) },
    socialAccount: { findFirst: (...a: unknown[]) => mockSocialAccountFindFirst(...a) },
    organization: { findFirst: (...a: unknown[]) => mockOrgFindFirst(...a) },
  },
}))

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('TenantViolation', () => {
  it('has name "TenantViolation"', () => {
    const err = new TenantViolation('contact', 'abc')
    expect(err.name).toBe('TenantViolation')
  })

  it('includes entity and id in message', () => {
    const err = new TenantViolation('contact', 'abc-123')
    expect(err.message).toContain('contact')
    expect(err.message).toContain('abc-123')
  })

  it('is an instance of Error', () => {
    expect(new TenantViolation('x', 'y')).toBeInstanceOf(Error)
  })
})

describe('getOrg', () => {
  it('returns the org when user is an active member', async () => {
    const org = { id: 'org-1', name: 'Acme' }
    mockOrgFindFirst.mockResolvedValue(org)

    const result = await getOrg('user-1', 'org-1')

    expect(result).toEqual(org)
    expect(mockOrgFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'org-1' }),
      })
    )
  })

  it('returns null when user is not a member', async () => {
    mockOrgFindFirst.mockResolvedValue(null)

    const result = await getOrg('outsider', 'org-1')

    expect(result).toBeNull()
  })
})

describe('assertBelongsToOrg', () => {
  it('resolves without error when contact belongs to org', async () => {
    mockContactFindFirst.mockResolvedValue({ id: 'contact-1' })

    await expect(
      assertBelongsToOrg('org-1', { contactId: 'contact-1' })
    ).resolves.toBeUndefined()
  })

  it('throws TenantViolation when contact does not belong to org', async () => {
    mockContactFindFirst.mockResolvedValue(null)

    await expect(
      assertBelongsToOrg('org-1', { contactId: 'foreign-contact' })
    ).rejects.toThrow(TenantViolation)
  })

  it('throws TenantViolation when publication does not belong to org', async () => {
    mockPublicationFindFirst.mockResolvedValue(null)

    await expect(
      assertBelongsToOrg('org-1', { publicationId: 'foreign-pub' })
    ).rejects.toThrow(TenantViolation)
  })

  it('throws TenantViolation when socialAccount does not belong to org', async () => {
    mockSocialAccountFindFirst.mockResolvedValue(null)

    await expect(
      assertBelongsToOrg('org-1', { socialAccountId: 'foreign-account' })
    ).rejects.toThrow(TenantViolation)
  })

  it('resolves when no checks are provided', async () => {
    await expect(assertBelongsToOrg('org-1', {})).resolves.toBeUndefined()
  })

  it('runs multiple checks in parallel and throws if any fail', async () => {
    mockContactFindFirst.mockResolvedValue({ id: 'contact-1' })
    mockPublicationFindFirst.mockResolvedValue(null) // this one fails

    await expect(
      assertBelongsToOrg('org-1', {
        contactId: 'contact-1',
        publicationId: 'foreign-pub',
      })
    ).rejects.toThrow(TenantViolation)
  })

  it('skips null/undefined IDs without querying', async () => {
    await assertBelongsToOrg('org-1', { contactId: null })

    expect(mockContactFindFirst).not.toHaveBeenCalled()
  })

  it('queries with the correct organizationId', async () => {
    mockContactFindFirst.mockResolvedValue({ id: 'c1' })

    await assertBelongsToOrg('org-99', { contactId: 'c1' })

    expect(mockContactFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-99' }),
      })
    )
  })
})

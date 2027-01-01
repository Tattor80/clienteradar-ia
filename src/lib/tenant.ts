import { prisma } from "./prisma"

/**
 * Returns the org only if the user is an active member. Replaces the
 * findFirst-based getOrg helpers that were ambiguous for multi-org users.
 */
export async function getOrg(userId: string, organizationId: string) {
  return prisma.organization.findFirst({
    where: { id: organizationId, memberships: { some: { userId } } },
  })
}

/**
 * Validates that every provided foreign-key ID belongs to organizationId.
 * Throws a typed error so the caller can return 422.
 */
export async function assertBelongsToOrg(
  organizationId: string,
  checks: {
    contactId?: string | null
    publicationId?: string | null
    socialAccountId?: string | null
  }
): Promise<void> {
  const queries: Promise<unknown>[] = []

  if (checks.contactId) {
    queries.push(
      prisma.contact
        .findFirst({ where: { id: checks.contactId, organizationId }, select: { id: true } })
        .then((r) => {
          if (!r) throw new TenantViolation("contact", checks.contactId!)
        })
    )
  }

  if (checks.publicationId) {
    queries.push(
      prisma.publication
        .findFirst({ where: { id: checks.publicationId, organizationId }, select: { id: true } })
        .then((r) => {
          if (!r) throw new TenantViolation("publication", checks.publicationId!)
        })
    )
  }

  if (checks.socialAccountId) {
    queries.push(
      prisma.socialAccount
        .findFirst({ where: { id: checks.socialAccountId, organizationId }, select: { id: true } })
        .then((r) => {
          if (!r) throw new TenantViolation("socialAccount", checks.socialAccountId!)
        })
    )
  }

  await Promise.all(queries)
}

export class TenantViolation extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} does not belong to this organization`)
    this.name = "TenantViolation"
  }
}

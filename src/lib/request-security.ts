import { timingSafeEqual } from "crypto"

export function safeSecretEqual(provided: string | null, expected: string | null | undefined) {
  if (!provided || !expected) return false
  const left = Buffer.from(provided)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function isInternalRequest(req: Request) {
  return safeSecretEqual(req.headers.get("x-internal-secret"), process.env.INTERNAL_API_SECRET)
}

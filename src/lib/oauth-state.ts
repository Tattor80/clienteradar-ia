import { createHmac, randomBytes, timingSafeEqual } from "crypto"

const MAX_AGE_MS = 10 * 60 * 1000

type StatePayload = { organizationId: string; expiresAt: number; nonce: string }

function secret() {
  const value = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!value) throw new Error("Falta AUTH_SECRET para firmar la conexión social.")
  return value
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url")
}

export function createOAuthState(organizationId: string) {
  const payload: StatePayload = {
    organizationId,
    expiresAt: Date.now() + MAX_AGE_MS,
    nonce: randomBytes(16).toString("base64url"),
  }
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${encoded}.${signature(encoded)}`
}

export function verifyOAuthState(state: string, organizationId: string) {
  const [encoded, provided] = state.split(".")
  if (!encoded || !provided) return false

  const expected = signature(encoded)
  const left = Buffer.from(provided)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return false

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as StatePayload
    return payload.organizationId === organizationId && payload.expiresAt >= Date.now()
  } catch {
    return false
  }
}

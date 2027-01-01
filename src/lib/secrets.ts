import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto"

const PREFIX = "enc:v1"

function encryptionKey() {
  const configured = process.env.TOKEN_ENCRYPTION_KEY?.trim()
  if (!configured) {
    throw new Error("Falta TOKEN_ENCRYPTION_KEY para proteger las credenciales sociales.")
  }

  // Accept a 32-byte base64/hex key; other non-empty values are deliberately
  // hashed so a malformed length never weakens or crashes AES setup silently.
  if (/^[0-9a-f]{64}$/i.test(configured)) return Buffer.from(configured, "hex")
  const base64 = Buffer.from(configured, "base64")
  if (base64.length === 32 && base64.toString("base64") === configured) return base64
  return createHash("sha256").update(configured, "utf8").digest()
}

export function encryptSecret(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return [PREFIX, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":")
}

export function decryptSecret(value: string) {
  if (!value.startsWith(`${PREFIX}:`)) return value
  const [, , iv, tag, encrypted] = value.split(":")
  if (!iv || !tag || !encrypted) throw new Error("La credencial cifrada no tiene un formato válido.")

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"))
  decipher.setAuthTag(Buffer.from(tag, "base64url"))
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64url")),
    decipher.final(),
  ]).toString("utf8")
}

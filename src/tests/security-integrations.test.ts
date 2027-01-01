import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { decryptSecret, encryptSecret } from "@/lib/secrets"
import { createOAuthState, verifyOAuthState } from "@/lib/oauth-state"
import { safeSecretEqual } from "@/lib/request-security"

beforeEach(() => {
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", "0123456789abcdef".repeat(4))
  vi.stubEnv("AUTH_SECRET", "secreto-de-pruebas-largo")
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe("credenciales y autorización", () => {
  it("cifra y recupera tokens sin guardar el valor original", () => {
    const encrypted = encryptSecret("token-secreto")
    expect(encrypted).not.toContain("token-secreto")
    expect(encrypted).toMatch(/^enc:v1:/)
    expect(decryptSecret(encrypted)).toBe("token-secreto")
    expect(encryptSecret("token-secreto")).not.toBe(encrypted)
  })

  it("rechaza una credencial manipulada", () => {
    const encrypted = encryptSecret("token-secreto")
    const tampered = `${encrypted.slice(0, -4)}AAAA`
    expect(() => decryptSecret(tampered)).toThrow()
  })

  it("firma el estado OAuth y limita su validez", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-17T10:00:00Z"))
    const state = createOAuthState("org-1")
    expect(verifyOAuthState(state, "org-1")).toBe(true)
    expect(verifyOAuthState(state, "org-2")).toBe(false)
    expect(verifyOAuthState(`${state}x`, "org-1")).toBe(false)
    vi.setSystemTime(new Date("2026-12-17T10:11:00Z"))
    expect(verifyOAuthState(state, "org-1")).toBe(false)
  })

  it("compara secretos sin aceptar valores ausentes", () => {
    expect(safeSecretEqual("abc", "abc")).toBe(true)
    expect(safeSecretEqual("abc", "abd")).toBe(false)
    expect(safeSecretEqual(null, "abc")).toBe(false)
    expect(safeSecretEqual("abc", undefined)).toBe(false)
  })
})

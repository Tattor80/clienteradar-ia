"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function WhatsAppConnectForm() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)
    const form = event.currentTarget
    const fields = new FormData(form)
    try {
      const res = await fetch("/api/social-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: "whatsapp",
          handle: `chatwoot_${String(fields.get("chatwootAccountId"))}`,
          displayName: String(fields.get("displayName") || "WhatsApp · Chatwoot"),
          chatwootBaseUrl: fields.get("chatwootBaseUrl"),
          chatwootAccountId: fields.get("chatwootAccountId"),
          accessToken: fields.get("accessToken"),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Revisa los datos de Chatwoot.")
      form.reset()
      setSuccess(true)
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo conectar WhatsApp.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <details className="rounded-lg border bg-white px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium">Configurar WhatsApp mediante Chatwoot</summary>
      <form onSubmit={connect} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="wa-name">Nombre visible</Label>
          <Input id="wa-name" name="displayName" className="mt-1" placeholder="WhatsApp comercial" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="wa-url">URL HTTPS de Chatwoot *</Label>
          <Input id="wa-url" name="chatwootBaseUrl" type="url" required className="mt-1" placeholder="https://chatwoot.tudominio.com" />
        </div>
        <div>
          <Label htmlFor="wa-account">ID de cuenta *</Label>
          <Input id="wa-account" name="chatwootAccountId" required className="mt-1" placeholder="1" />
        </div>
        <div>
          <Label htmlFor="wa-token">Token de API *</Label>
          <Input id="wa-token" name="accessToken" type="password" required autoComplete="off" className="mt-1" />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading}>{loading ? "Guardando…" : "Guardar conexión de WhatsApp"}</Button>
          <p className="mt-2 text-xs text-zinc-500">El token se cifra antes de guardarse y nunca se devuelve al navegador.</p>
          {success && <p role="status" className="mt-2 text-sm text-emerald-700">Conexión guardada.</p>}
          {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      </form>
    </details>
  )
}

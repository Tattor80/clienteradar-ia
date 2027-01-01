"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, CheckCircle2 } from "lucide-react"

export function ChangePasswordForm() {
  const [loading, setLoading]   = useState(false)
  const [success, setSuccess]   = useState(false)
  const [error, setError]       = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setSuccess(false)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const newPassword    = fd.get("newPassword") as string
    const confirmPassword = fd.get("confirmPassword") as string

    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden.")
      setLoading(false)
      return
    }

    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: fd.get("currentPassword"),
        newPassword,
      }),
    })

    const data = await res.json()
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : "Error al cambiar la contraseña.")
    } else {
      setSuccess(true)
      ;(e.target as HTMLFormElement).reset()
    }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border bg-white p-4 space-y-3">
      <div>
        <Label htmlFor="currentPassword">Contraseña actual</Label>
        <Input id="currentPassword" name="currentPassword" type="password" required className="mt-1" />
      </div>
      <div>
        <Label htmlFor="newPassword">Nueva contraseña</Label>
        <Input id="newPassword" name="newPassword" type="password" required minLength={8} className="mt-1" />
        <p className="text-xs text-zinc-400 mt-1">Mínimo 8 caracteres</p>
      </div>
      <div>
        <Label htmlFor="confirmPassword">Repetir nueva contraseña</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" required className="mt-1" />
      </div>

      {error   && <p className="text-sm text-red-600">{error}</p>}
      {success && (
        <div className="flex items-center gap-2 text-sm text-emerald-600">
          <CheckCircle2 className="h-4 w-4" /> Contraseña cambiada correctamente.
        </div>
      )}

      <Button type="submit" size="sm" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cambiar contraseña"}
      </Button>
    </form>
  )
}

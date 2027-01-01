"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"

interface Props {
  orgId:   string
  name:    string
  sector:  string
  canEdit: boolean
}

export function OrgSettingsForm({ orgId, name, sector, canEdit }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setSaved(false)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const res = await fetch(`/api/organizations/${orgId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name:   fd.get("name"),
        sector: fd.get("sector") || undefined,
      }),
    })

    if (!res.ok) {
      setError("Error al guardar los cambios.")
      setLoading(false)
      return
    }

    setSaved(true)
    setLoading(false)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border bg-white p-4 space-y-4">
      <div>
        <Label htmlFor="org-name">Nombre de la organización</Label>
        <Input
          id="org-name"
          name="name"
          defaultValue={name}
          required
          disabled={!canEdit}
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="org-sector">Sector</Label>
        <Input
          id="org-sector"
          name="sector"
          defaultValue={sector}
          disabled={!canEdit}
          className="mt-1"
          placeholder="consultoría, ecommerce, salud, inmobiliaria..."
        />
      </div>

      {error  && <p className="text-sm text-red-600">{error}</p>}
      {saved  && <p className="text-sm text-emerald-600">Cambios guardados.</p>}

      {canEdit && (
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar cambios"}
        </Button>
      )}
    </form>
  )
}

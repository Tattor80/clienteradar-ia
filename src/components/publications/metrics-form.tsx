"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BarChart3, Loader2 } from "lucide-react"

interface Props {
  publicationId: string
  publicationTitle: string
}

const FIELDS = [
  { name: "impressions",           label: "Impresiones" },
  { name: "reach",                 label: "Alcance" },
  { name: "likes",                 label: "Likes" },
  { name: "comments",              label: "Comentarios" },
  { name: "shares",                label: "Compartidos" },
  { name: "saves",                 label: "Guardados" },
  { name: "clicks",                label: "Clics" },
  { name: "messagesGenerated",     label: "Mensajes generados" },
  { name: "leadsGenerated",        label: "Leads generados" },
  { name: "opportunitiesGenerated", label: "Oportunidades generadas" },
  { name: "revenueAttributed",     label: "Ingresos atribuidos (€)" },
] as const

export function MetricsForm({ publicationId, publicationTitle }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(
      FIELDS.map(({ name }) => [name, Number(fd.get(name) ?? 0)])
    )

    const res = await fetch(`/api/publications/${publicationId}/metrics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      setError("Error al guardar las métricas.")
      setLoading(false)
      return
    }

    setOpen(false)
    setLoading(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <BarChart3 className="h-3.5 w-3.5" />
        Registrar métricas
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Métricas de publicación</DialogTitle>
            <p className="text-xs text-zinc-500 truncate">{publicationTitle}</p>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3 mt-2">
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map(({ name, label }) => (
                <div key={name}>
                  <Label htmlFor={name} className="text-xs">{label}</Label>
                  <Input id={name} name={name} type="number" min="0" defaultValue={0} className="mt-1 text-sm" />
                </div>
              ))}
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2 pt-1">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar métricas"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

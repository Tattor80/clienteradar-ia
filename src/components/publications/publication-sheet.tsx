"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"

interface Campaign { id: string; name: string }
interface SocialAccount { id: string; handle: string; displayName: string | null; platform: string }
interface Props { campaigns?: Campaign[]; socialAccounts?: SocialAccount[] }

const FORMATS = ["text","link","image","video","reel","story"] as const
const OBJECTIVES = [
  { value: "awareness",  label: "Reconocimiento" },
  { value: "engagement", label: "Interacción" },
  { value: "leads",      label: "Captación de leads" },
  { value: "sales",      label: "Ventas directas" },
  { value: "retention",  label: "Retención" },
] as const

export function PublicationSheet({ campaigns = [], socialAccounts = [] }: Props) {
  const router = useRouter()
  const [open, setOpen]         = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [format, setFormat]     = useState<string>("text")
  const [objective, setObjective] = useState<string>("awareness")
  const [status, setStatus]     = useState<string>("draft")
  const [campaignId, setCampaignId] = useState<string>("")
  const [socialAccountId, setSocialAccountId] = useState<string>("")

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const scheduledAt = fd.get("scheduledAt") as string

    const res = await fetch("/api/publications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title:      fd.get("title") || undefined,
        body:       fd.get("body"),
        format,
        objective,
        status,
        campaignId: campaignId || undefined,
        socialAccountId: socialAccountId || undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        linkUrl:    fd.get("linkUrl") || undefined,
        mediaUrl:   fd.get("mediaUrl") || undefined,
      }),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(typeof data.error === "string" ? data.error : "Error al crear la publicación.")
      setLoading(false)
      return
    }

    setOpen(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Nueva publicación
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Nueva publicación</SheetTitle>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="title">Título (opcional)</Label>
              <Input id="title" name="title" className="mt-1" placeholder="Título interno para identificarla" />
            </div>
            <div>
              <Label htmlFor="body">Contenido *</Label>
              <Textarea id="body" name="body" required rows={5} className="mt-1" placeholder="Texto de la publicación..." />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Formato</Label>
                <Select value={format} onValueChange={(v) => setFormat(v ?? "text")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMATS.map((f) => (
                      <SelectItem key={f} value={f} className="capitalize">{f}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Objetivo</Label>
                <Select value={objective} onValueChange={(v) => setObjective(v ?? "awareness")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OBJECTIVES.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Cuenta social</Label>
              <Select value={socialAccountId} onValueChange={(v) => setSocialAccountId(v ?? "")}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Selecciona una cuenta" />
                </SelectTrigger>
                <SelectContent>
                  {socialAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.displayName ?? account.handle} · {account.platform}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {socialAccounts.length === 0 && (
                <p className="mt-1 text-xs text-zinc-500">
                  <a href="/settings" className="text-indigo-600 hover:underline">Conecta una cuenta</a> para publicar o programar.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Estado</Label>
                <Select value={status} onValueChange={(v) => setStatus(v ?? "draft")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Borrador</SelectItem>
                    <SelectItem value="scheduled">Programada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="scheduledAt">Fecha programada</Label>
                <Input id="scheduledAt" name="scheduledAt" type="datetime-local" className="mt-1" required={status === "scheduled"} />
              </div>
            </div>

            {campaigns.length > 0 && (
              <div>
                <Label>Campaña</Label>
                <Select value={campaignId} onValueChange={(v) => setCampaignId(v ?? "")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sin campaña" />
                  </SelectTrigger>
                  <SelectContent>
                    {campaigns.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="linkUrl">Enlace de destino (para publicaciones de enlace)</Label>
              <Input id="linkUrl" name="linkUrl" type="url" className="mt-1" placeholder="https://..." />
            </div>

            <div>
              <Label htmlFor="mediaUrl">URL pública de imagen o vídeo</Label>
              <Input id="mediaUrl" name="mediaUrl" type="url" className="mt-1" placeholder="https://..." />
              <p className="mt-1 text-xs text-zinc-500">Debe ser accesible públicamente por la plataforma social.</p>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? "Guardando..." : "Crear publicación"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"

const CHANNELS = [
  { value: "instagram_dm",       label: "Instagram DM" },
  { value: "instagram_comment",  label: "Instagram comentario" },
  { value: "facebook_message",   label: "Facebook mensaje" },
  { value: "facebook_comment",   label: "Facebook comentario" },
  { value: "whatsapp",           label: "WhatsApp" },
  { value: "linkedin_message",   label: "LinkedIn mensaje" },
  { value: "linkedin_comment",   label: "LinkedIn comentario" },
  { value: "tiktok_comment",     label: "TikTok comentario" },
  { value: "email",              label: "Email" },
  { value: "manual",             label: "Nota manual" },
] as const

interface Props {
  contacts: { id: string; name: string }[]
  defaultContactId?: string
}

export function InteractionSheet({ contacts, defaultContactId }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [channel, setChannel] = useState<string>("")
  const [contactId, setContactId] = useState<string>(defaultContactId ?? "")
  const [direction, setDirection] = useState<string>("inbound")
  const [analyzeAfter, setAnalyzeAfter] = useState(true)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!channel) return
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)

    const res = await fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactId:  contactId || undefined,
        channel,
        content:    fd.get("content"),
        direction,
      }),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(typeof data.error === "string" ? data.error : "Error al registrar la interacción.")
      setLoading(false)
      return
    }

    const { data: interaction } = await res.json()

    if (analyzeAfter) {
      fetch(`/api/interactions/${interaction.id}/analyze`, { method: "POST" }).catch(() => null)
    }

    setOpen(false)
    setChannel("")
    setLoading(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Registrar interacción
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Registrar interacción</SheetTitle>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!defaultContactId && contacts.length > 0 && (
              <div>
                <Label>Contacto</Label>
                <Select value={contactId} onValueChange={(v) => setContactId(v ?? "")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Selecciona contacto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {contacts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Canal *</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v ?? "")}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Selecciona canal..." />
                </SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((ch) => (
                    <SelectItem key={ch.value} value={ch.value}>{ch.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Dirección</Label>
              <Select value={direction} onValueChange={(v) => setDirection(v ?? "inbound")}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inbound">Entrante (el contacto nos escribió)</SelectItem>
                  <SelectItem value="outbound">Saliente (nosotros escribimos)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="content">Mensaje *</Label>
              <Textarea id="content" name="content" required rows={5} className="mt-1" placeholder="Escribe o pega el mensaje aquí..." />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="analyzeAfter"
                type="checkbox"
                checked={analyzeAfter}
                onChange={(e) => setAnalyzeAfter(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300"
              />
              <Label htmlFor="analyzeAfter" className="font-normal cursor-pointer">
                Analizar con IA automáticamente
              </Label>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={loading || !channel} className="flex-1">
                {loading ? "Guardando..." : "Registrar"}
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

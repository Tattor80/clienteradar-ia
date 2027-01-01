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

interface Props {
  contacts?:     { id: string; name: string }[]
  opportunities?: { id: string; title: string }[]
  defaultContactId?:     string
  defaultOpportunityId?: string
}

export function TaskSheet({ contacts = [], opportunities = [], defaultContactId, defaultOpportunityId }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [contactId, setContactId] = useState<string>(defaultContactId ?? "")
  const [opportunityId, setOpportunityId] = useState<string>(defaultOpportunityId ?? "")

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const dueAt = fd.get("dueAt") as string

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title:         fd.get("title"),
        description:   fd.get("description") || undefined,
        contactId:     contactId || undefined,
        opportunityId: opportunityId || undefined,
        dueAt:         dueAt ? new Date(dueAt).toISOString() : undefined,
      }),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(typeof data.error === "string" ? data.error : "Error al crear la tarea.")
      setLoading(false)
      return
    }

    setOpen(false)
    setLoading(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Nueva tarea
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Nueva tarea</SheetTitle>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="title">Título *</Label>
              <Input id="title" name="title" required className="mt-1" />
            </div>
            <div>
              <Label htmlFor="description">Descripción</Label>
              <Textarea id="description" name="description" rows={3} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="dueAt">Fecha límite</Label>
              <Input id="dueAt" name="dueAt" type="datetime-local" className="mt-1" />
            </div>

            {!defaultContactId && contacts.length > 0 && (
              <div>
                <Label>Contacto relacionado</Label>
                <Select value={contactId} onValueChange={(v) => setContactId(v ?? "")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Ninguno" />
                  </SelectTrigger>
                  <SelectContent>
                    {contacts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {!defaultOpportunityId && opportunities.length > 0 && (
              <div>
                <Label>Oportunidad relacionada</Label>
                <Select value={opportunityId} onValueChange={(v) => setOpportunityId(v ?? "")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Ninguna" />
                  </SelectTrigger>
                  <SelectContent>
                    {opportunities.map((o) => (
                      <SelectItem key={o.id} value={o.id} className="truncate">{o.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? "Guardando..." : "Crear tarea"}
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

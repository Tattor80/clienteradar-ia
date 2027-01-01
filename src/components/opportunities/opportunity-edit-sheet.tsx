"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pencil } from "lucide-react"

const STAGES = [
  { value: "new",         label: "Nueva" },
  { value: "contacted",   label: "Contactado" },
  { value: "qualified",   label: "Calificado" },
  { value: "proposal",    label: "Propuesta" },
  { value: "negotiation", label: "Negociación" },
  { value: "won",         label: "Ganada" },
  { value: "lost",        label: "Perdida" },
] as const

interface Opp {
  id:              string
  title:           string
  serviceInterest: string
  valueEstimated:  number | null
  probability:     number
  stage:           string
  nextAction:      string
}

export function OpportunityEditSheet({ opp }: { opp: Opp }) {
  const router = useRouter()
  const [open, setOpen]       = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [stage, setStage]     = useState(opp.stage)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const value      = fd.get("valueEstimated") as string
    const nextActionAt = fd.get("nextActionAt") as string

    const res = await fetch(`/api/opportunities/${opp.id}`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title:           fd.get("title"),
        serviceInterest: fd.get("serviceInterest") || undefined,
        valueEstimated:  value ? Number(value) : undefined,
        probability:     Number(fd.get("probability") ?? 10),
        stage,
        nextAction:      fd.get("nextAction") || undefined,
        nextActionAt:    nextActionAt ? new Date(nextActionAt).toISOString() : undefined,
      }),
    })

    if (!res.ok) { setError("Error al guardar."); setLoading(false); return }

    setOpen(false)
    setLoading(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" variant="outline" className="gap-2 shrink-0" onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" />
        Editar
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Editar oportunidad</SheetTitle>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="opp-title">Título *</Label>
              <Input id="opp-title" name="title" defaultValue={opp.title} required className="mt-1" />
            </div>
            <div>
              <Label htmlFor="opp-service">Servicio / producto</Label>
              <Input id="opp-service" name="serviceInterest" defaultValue={opp.serviceInterest} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="opp-value">Valor (€)</Label>
                <Input id="opp-value" name="valueEstimated" type="number" min="0" defaultValue={opp.valueEstimated ?? ""} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="opp-prob">Probabilidad (%)</Label>
                <Input id="opp-prob" name="probability" type="number" min="0" max="100" defaultValue={opp.probability} className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Etapa</Label>
              <Select value={stage} onValueChange={(v) => setStage(v ?? opp.stage)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="opp-action">Próxima acción</Label>
              <Input id="opp-action" name="nextAction" defaultValue={opp.nextAction} className="mt-1" placeholder="Llamar el lunes, enviar propuesta..." />
            </div>
            <div>
              <Label htmlFor="opp-action-date">Fecha próxima acción</Label>
              <Input id="opp-action-date" name="nextActionAt" type="datetime-local" className="mt-1" />
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? "Guardando..." : "Guardar"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}

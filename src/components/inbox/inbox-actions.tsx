"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CheckCheck, TrendingUp, MessageSquare, Loader2 } from "lucide-react"

interface Props {
  interactionId: string
  contactId: string | null
  suggestedReply: string | null
}

export function InboxActions({ interactionId, contactId, suggestedReply }: Props) {
  const router = useRouter()
  const [converting, setConverting] = useState(false)
  const [marking, setMarking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState("")
  const [value, setValue] = useState("")

  async function markHandled() {
    setMarking(true)
    await fetch(`/api/interactions/${interactionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_handled" }),
    })
    setMarking(false)
    router.refresh()
  }

  async function convertToOpportunity() {
    if (!title.trim()) return
    setSaving(true)
    const res = await fetch(`/api/interactions/${interactionId}/convert-to-opportunity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), valueEstimated: value ? Number(value) : undefined }),
    })
    setSaving(false)
    if (res.ok) {
      setConverting(false)
      router.push("/opportunities")
    }
  }

  return (
    <div className="flex items-center gap-2 mt-3 flex-wrap">
      {suggestedReply && (
        <div className="w-full rounded-md bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-800">
          <p className="text-xs font-semibold text-indigo-500 mb-1 flex items-center gap-1">
            <MessageSquare className="h-3 w-3" /> Respuesta sugerida
          </p>
          {suggestedReply}
        </div>
      )}

      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
        disabled={!contactId}
        onClick={() => setConverting(true)}
      >
        <TrendingUp className="h-3.5 w-3.5" />
        Crear oportunidad
      </Button>

      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 text-zinc-600"
        disabled={marking}
        onClick={markHandled}
      >
        {marking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
        Marcar gestionado
      </Button>

      <Dialog open={converting} onOpenChange={setConverting}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Convertir en oportunidad</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label htmlFor="opp-title">Título *</Label>
              <Input
                id="opp-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1"
                placeholder="Ej: Consultoría mensual — María García"
              />
            </div>
            <div>
              <Label htmlFor="opp-value">Valor estimado (€)</Label>
              <Input
                id="opp-value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                type="number"
                min="0"
                className="mt-1"
                placeholder="1500"
              />
            </div>
            <Button onClick={convertToOpportunity} disabled={!title.trim() || saving} className="w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Crear oportunidad"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

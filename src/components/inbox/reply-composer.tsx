"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Send } from "lucide-react"

export function ReplyComposer({ interactionId, suggestedReply, canReply }: {
  interactionId: string
  suggestedReply: string | null
  canReply: boolean
}) {
  const router = useRouter()
  const [content, setContent] = useState(suggestedReply ?? "")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch(`/api/interactions/${interactionId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo responder.")
      setMessage("Respuesta enviada y registrada en el CRM.")
      setContent("")
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo responder.")
    } finally {
      setLoading(false)
    }
  }

  if (!canReply) {
    return <p className="mt-3 text-xs text-zinc-500">Conecta la cuenta de origen para responder desde aquí.</p>
  }

  return (
    <form onSubmit={submit} className="mt-3 max-w-2xl space-y-2">
      <label htmlFor={`reply-${interactionId}`} className="text-xs font-medium text-zinc-600">Responder en el canal</label>
      <Textarea
        id={`reply-${interactionId}`}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={3}
        required
        maxLength={5000}
        placeholder="Escribe una respuesta o utiliza la sugerencia de IA…"
      />
      <Button type="submit" size="sm" disabled={loading || !content.trim()} className="gap-2">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {loading ? "Enviando…" : "Enviar respuesta"}
      </Button>
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  )
}

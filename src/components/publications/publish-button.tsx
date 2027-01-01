"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Loader2, Send } from "lucide-react"

export function PublishButton({ publicationId, hasAccount, retry = false }: {
  publicationId: string
  hasAccount: boolean
  retry?: boolean
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function publish() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/publications/${publicationId}/publish`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo publicar.")
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo publicar.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={publish} disabled={loading || !hasAccount} className="gap-2">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {loading ? "Publicando…" : retry ? "Reintentar publicación" : "Publicar ahora"}
      </Button>
      {!hasAccount && <p className="text-xs text-zinc-500">Asocia una cuenta social para publicar.</p>}
      {error && <p role="alert" className="max-w-md text-sm text-red-600">{error}</p>}
    </div>
  )
}

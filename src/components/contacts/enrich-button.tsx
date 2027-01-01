"use client"
import { useState } from "react"
import { Sparkles } from "lucide-react"

export function EnrichButton({ contactId }: { contactId: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle")
  const [result, setResult] = useState<{ organization?: string; description?: string; city?: string; country?: string } | null>(null)

  async function handleEnrich() {
    setState("loading")
    try {
      const res = await fetch(`/api/contacts/${contactId}/enrich`, { method: "POST" })
      const json = await res.json()
      if (!res.ok) {
        setState("error")
        return
      }
      setResult(json.data)
      setState("done")
      // Reload page to reflect updated fields
      setTimeout(() => window.location.reload(), 1500)
    } catch {
      setState("error")
    }
  }

  if (state === "done" && result) {
    return (
      <span className="text-xs text-emerald-600 font-medium">
        ✓ {result.organization ?? "Enriquecido"}
      </span>
    )
  }

  return (
    <button
      onClick={handleEnrich}
      disabled={state === "loading"}
      className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm text-zinc-600 dark:text-zinc-400 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
      title="Enriquecer datos de la empresa via Hunter.io"
    >
      <Sparkles className="h-3.5 w-3.5" />
      {state === "loading" ? "Buscando…" : state === "error" ? "Sin datos" : "Enriquecer"}
    </button>
  )
}

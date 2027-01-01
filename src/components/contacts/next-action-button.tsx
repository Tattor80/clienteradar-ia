"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Sparkles, Loader2, ChevronDown, ChevronUp } from "lucide-react"

interface Props {
  contactId: string
}

interface ActionResult {
  action:    string
  reasoning: string
  urgency:   string
  channel:   string
}

const urgencyStyle: Record<string, string> = {
  high:   "bg-red-50 border-red-200 text-red-800",
  medium: "bg-amber-50 border-amber-200 text-amber-800",
  low:    "bg-zinc-50 border-zinc-200 text-zinc-700",
}

export function NextActionButton({ contactId }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ActionResult | null>(null)
  const [expanded, setExpanded] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setLoading(true)
    setError(null)

    const res = await fetch("/api/ai/next-best-action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactId }),
    })

    if (!res.ok) {
      setError("No se pudo calcular la próxima acción.")
      setLoading(false)
      return
    }

    const { data } = await res.json()
    setResult(data)
    setLoading(false)
    router.refresh()
  }

  if (result) {
    return (
      <div className={`rounded-lg border p-3 text-sm ${urgencyStyle[result.urgency] ?? urgencyStyle.medium}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            Próxima mejor acción
          </div>
          <button onClick={() => setExpanded((v) => !v)} className="opacity-60 hover:opacity-100">
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
        <p className="mt-1.5 font-medium">{result.action}</p>
        {expanded && (
          <>
            {result.reasoning && <p className="mt-1 opacity-80">{result.reasoning}</p>}
            {result.channel && (
              <p className="mt-1 text-xs opacity-70">Canal recomendado: <span className="font-medium capitalize">{result.channel}</span></p>
            )}
            <button onClick={handleClick} className="mt-2 text-xs underline opacity-60 hover:opacity-100">
              Recalcular
            </button>
          </>
        )}
      </div>
    )
  }

  return (
    <div>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 text-violet-600 border-violet-200 hover:bg-violet-50"
        disabled={loading}
        onClick={handleClick}
      >
        {loading
          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
          : <Sparkles className="h-3.5 w-3.5" />
        }
        {loading ? "Calculando..." : "Próxima acción IA"}
      </Button>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Zap, Loader2 } from "lucide-react"

interface Props {
  contactId: string
}

export function SummarizeButton({ contactId }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setLoading(true)
    setError(null)

    const res = await fetch("/api/ai/summarize-contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactId }),
    })

    if (!res.ok) {
      setError("No se pudo generar el resumen.")
    }

    setLoading(false)
    router.refresh()
  }

  return (
    <div>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
        disabled={loading}
        onClick={handleClick}
      >
        {loading
          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
          : <Zap className="h-3.5 w-3.5" />
        }
        {loading ? "Analizando..." : "Resumir con IA"}
      </Button>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}

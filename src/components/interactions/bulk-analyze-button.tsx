"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Sparkles, Loader2, CheckCircle2 } from "lucide-react"

interface Props {
  unanalyzedCount: number
}

export function BulkAnalyzeButton({ unanalyzedCount: initial }: Props) {
  const router = useRouter()
  const [running, setRunning]     = useState(false)
  const [remaining, setRemaining] = useState(initial)
  const [processed, setProcessed] = useState(0)
  const [done, setDone]           = useState(false)

  if (initial === 0) return null

  async function handleClick() {
    setRunning(true)
    setDone(false)

    let rem = remaining
    while (rem > 0) {
      const res = await fetch("/api/interactions/bulk-analyze", { method: "POST" })
      if (!res.ok) break
      const { data } = await res.json()
      setProcessed((p) => p + data.processed)
      setRemaining(data.remaining)
      rem = data.remaining
      if (data.processed === 0) break // nothing was processed, stop
    }

    setRunning(false)
    setDone(true)
    router.refresh()
  }

  return (
    <div className="flex items-center gap-3">
      <Button
        size="sm"
        variant="outline"
        onClick={handleClick}
        disabled={running || done}
        className="gap-2 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
      >
        {running
          ? <Loader2 className="h-4 w-4 animate-spin" />
          : done
            ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            : <Sparkles className="h-4 w-4" />
        }
        {running
          ? `Analizando... (quedan ${remaining})`
          : done
            ? `${processed} analizadas`
            : `Analizar ${remaining} pendiente${remaining !== 1 ? "s" : ""}`
        }
      </Button>
    </div>
  )
}

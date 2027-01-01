"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Trophy, XCircle, ChevronRight, ChevronLeft, Loader2, ExternalLink } from "lucide-react"

const STAGES = ["new","contacted","qualified","proposal","negotiation","won","lost"] as const
type Stage = typeof STAGES[number]

const stageLabel: Record<Stage, string> = {
  new: "Nueva", contacted: "Contactado", qualified: "Calificado",
  proposal: "Propuesta", negotiation: "Negociación", won: "Ganada", lost: "Perdida",
}

interface Props {
  id: string
  title: string
  contactName: string
  valueEstimated: number | null
  stage: Stage
  probability: number
}

export function OpportunityCard({ id, title, contactName, valueEstimated, stage, probability }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const stageIndex = STAGES.indexOf(stage)
  const prevStage = stageIndex > 0 && STAGES[stageIndex - 1] !== "won" && STAGES[stageIndex - 1] !== "lost"
    ? STAGES[stageIndex - 1] : null
  const nextStage = stageIndex < STAGES.length - 1 && STAGES[stageIndex + 1] !== "won" && STAGES[stageIndex + 1] !== "lost"
    ? STAGES[stageIndex + 1] : null

  async function move(newStage: Stage) {
    setLoading(true)
    await fetch(`/api/opportunities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: newStage }),
    })
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="rounded-lg border bg-white p-3 hover:shadow-sm transition-shadow group">
      <div className="flex items-start justify-between gap-1">
        <p className="font-medium text-sm line-clamp-2 flex-1">{title}</p>
        {loading
          ? <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400 shrink-0" />
          : (
            <DropdownMenu>
              <DropdownMenuTrigger className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-zinc-100 shrink-0">
                <MoreHorizontal className="h-3.5 w-3.5 text-zinc-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-sm">
                <DropdownMenuItem onClick={() => router.push(`/opportunities/${id}`)}>
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                  Ver detalle
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {prevStage && (
                  <DropdownMenuItem onClick={() => move(prevStage)}>
                    <ChevronLeft className="h-3.5 w-3.5 mr-1.5" />
                    Mover a {stageLabel[prevStage]}
                  </DropdownMenuItem>
                )}
                {nextStage && (
                  <DropdownMenuItem onClick={() => move(nextStage)}>
                    <ChevronRight className="h-3.5 w-3.5 mr-1.5" />
                    Mover a {stageLabel[nextStage]}
                  </DropdownMenuItem>
                )}
                {(prevStage || nextStage) && <DropdownMenuSeparator />}
                <DropdownMenuItem onClick={() => move("won")} className="text-emerald-600">
                  <Trophy className="h-3.5 w-3.5 mr-1.5" />
                  Marcar ganada
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => move("lost")} className="text-red-600">
                  <XCircle className="h-3.5 w-3.5 mr-1.5" />
                  Marcar perdida
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      </div>
      <p className="text-xs text-zinc-400 mt-1">{contactName}</p>
      <div className="flex items-center justify-between mt-2">
        {valueEstimated ? (
          <p className="text-xs text-emerald-600 font-medium">
            {valueEstimated.toLocaleString("es-ES")} €
          </p>
        ) : <span />}
        <span className="text-xs text-zinc-400">{probability}%</span>
      </div>
    </div>
  )
}

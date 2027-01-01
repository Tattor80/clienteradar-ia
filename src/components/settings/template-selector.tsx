"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2 } from "lucide-react"

interface Template {
  id:     string
  name:   string
  sector: string
  defaultPipeline:   unknown
  defaultReplies:    unknown
  defaultQuestions:  unknown
  defaultCampaignIdeas: unknown
}

interface Props {
  orgId:     string
  templates: Template[]
  currentSector: string | null
}

const SECTOR_EMOJI: Record<string, string> = {
  "servicios profesionales": "💼",
  "ecommerce": "🛍️",
  "inmobiliaria": "🏠",
  "salud y bienestar": "🏥",
  "educación": "📚",
  "restauración y hostelería": "🍽️",
}

export function TemplateSelector({ orgId, templates, currentSector }: Props) {
  const router = useRouter()
  const [applying, setApplying] = useState<string | null>(null)
  const [applied, setApplied] = useState<string | null>(null)

  async function applyTemplate(templateId: string, sector: string) {
    setApplying(templateId)
    const res = await fetch(`/api/organizations/${orgId}/apply-template`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId }),
    })
    if (res.ok) {
      setApplied(sector)
      router.refresh()
    }
    setApplying(null)
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-500">
        Aplica una plantilla sectorial para configurar automáticamente el pipeline, las preguntas de cualificación y las respuestas tipo de tu industria.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {templates.map((t) => {
          const isActive = (applied ?? currentSector) === t.sector
          return (
            <button
              key={t.id}
              onClick={() => applyTemplate(t.id, t.sector)}
              disabled={applying !== null || isActive}
              className={`rounded-lg border p-3 text-left transition-all hover:shadow-sm disabled:cursor-not-allowed ${
                isActive
                  ? "border-indigo-300 bg-indigo-50"
                  : "bg-white hover:border-indigo-200"
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-lg">{SECTOR_EMOJI[t.sector] ?? "🏢"}</span>
                {isActive && <CheckCircle2 className="h-4 w-4 text-indigo-500 shrink-0" />}
                {applying === t.id && <Loader2 className="h-4 w-4 animate-spin text-zinc-400 shrink-0" />}
              </div>
              <p className="text-sm font-medium mt-1 capitalize">{t.sector}</p>
              <p className="text-xs text-zinc-400 mt-0.5">{t.name}</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}

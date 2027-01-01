"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Sparkles, Loader2, ChevronDown, ChevronUp, Trophy, AlertTriangle, ArrowRight } from "lucide-react"

interface Report {
  headline:          string
  wins:              string[]
  risks:             string[]
  actions:           string[]
  opportunityOfWeek: string
}

export function WeeklyReportButton() {
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [expanded, setExpanded] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function generate() {
    setLoading(true)
    setError(null)

    const res = await fetch("/api/ai/weekly-report", { method: "POST" })
    if (!res.ok) {
      setError("No se pudo generar el informe.")
      setLoading(false)
      return
    }

    const { data } = await res.json()
    setReport(data)
    setLoading(false)
  }

  if (report) {
    return (
      <div className="rounded-lg border bg-indigo-50 border-indigo-100 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
            <h3 className="font-semibold text-indigo-900">{report.headline}</h3>
          </div>
          <button onClick={() => setExpanded((v) => !v)} className="text-indigo-400 hover:text-indigo-600">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {expanded && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <h4 className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Trophy className="h-3 w-3" /> Logros
              </h4>
              <ul className="space-y-1">
                {report.wins.map((w, i) => (
                  <li key={i} className="text-sm text-emerald-800 flex items-start gap-1.5">
                    <span className="text-emerald-500 mt-0.5">✓</span>{w}
                  </li>
                ))}
                {report.wins.length === 0 && <li className="text-xs text-zinc-400">Sin logros esta semana.</li>}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Riesgos
              </h4>
              <ul className="space-y-1">
                {report.risks.map((r, i) => (
                  <li key={i} className="text-sm text-amber-800 flex items-start gap-1.5">
                    <span className="text-amber-500 mt-0.5">⚠</span>{r}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                <ArrowRight className="h-3 w-3" /> Acciones
              </h4>
              <ol className="space-y-1">
                {report.actions.map((a, i) => (
                  <li key={i} className="text-sm text-indigo-800 flex items-start gap-1.5">
                    <span className="font-bold text-indigo-400 shrink-0">{i + 1}.</span>{a}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {expanded && report.opportunityOfWeek && (
          <div className="rounded-md bg-white border border-indigo-100 p-3 text-sm text-indigo-800">
            <span className="font-semibold">Oportunidad de la semana: </span>
            {report.opportunityOfWeek}
          </div>
        )}

        <Button size="sm" variant="outline" onClick={generate} disabled={loading} className="text-indigo-600 border-indigo-200">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Regenerar informe"}
        </Button>
      </div>
    )
  }

  return (
    <div>
      <Button
        onClick={generate}
        disabled={loading}
        className="gap-2 bg-indigo-600 hover:bg-indigo-700"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {loading ? "Generando informe..." : "Generar informe semanal IA"}
      </Button>
      {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
    </div>
  )
}

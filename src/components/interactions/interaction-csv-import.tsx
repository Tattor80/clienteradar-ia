"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Upload, Loader2, CheckCircle2, AlertCircle } from "lucide-react"

interface Row {
  channel?:       string
  content?:       string
  direction?:     string
  contactHandle?: string
  receivedAt?:    string
  [key: string]:  string | undefined
}

const VALID_CHANNELS = new Set([
  "instagram_dm","instagram_comment","facebook_message","facebook_comment",
  "whatsapp","linkedin_message","linkedin_comment","tiktok_comment","email","manual",
])

function parseCSV(text: string): Row[] {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase())
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""))
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""])) as Row
  })
}

export function InteractionCsvImport() {
  const router   = useRouter()
  const fileRef  = useRef<HTMLInputElement>(null)
  const [open, setOpen]     = useState(false)
  const [rows, setRows]     = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [result, setResult]   = useState<{ created: number } | null>(null)
  const [error, setError]     = useState<string | null>(null)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const parsed = parseCSV(ev.target?.result as string)
      setRows(parsed)
      setResult(null)
      setError(null)
    }
    reader.readAsText(file, "UTF-8")
  }

  async function handleImport() {
    const valid = rows.filter((r) =>
      r.channel && VALID_CHANNELS.has(r.channel) && r.content?.trim()
    )
    if (valid.length === 0) {
      setError("No hay filas válidas. Revisa que 'channel' y 'content' estén rellenos.")
      return
    }

    setLoading(true)
    setError(null)

    const payload = valid.map((r) => ({
      channel:       r.channel,
      content:       r.content!.trim(),
      direction:     r.direction === "outbound" ? "outbound" : "inbound",
      contactHandle: r.contacthandle ?? r.contactHandle ?? undefined,
      receivedAt:    r.receivedat ?? r.receivedAt ?? undefined,
    }))

    const res = await fetch("/api/interactions/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(typeof data.error === "string" ? data.error : "Error en la importación.")
      setLoading(false)
      return
    }

    const { data } = await res.json()
    setResult(data)
    setRows([])
    if (fileRef.current) fileRef.current.value = ""
    setLoading(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" />
        Importar CSV
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Importar interacciones desde CSV</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="rounded-md bg-zinc-50 border p-3 text-xs text-zinc-600 space-y-1">
              <p className="font-medium">Columnas esperadas:</p>
              <p>
                <span className="font-mono text-red-600">channel</span> · <span className="font-mono text-red-600">content</span> (requeridos) ·{" "}
                <span className="font-mono">direction</span> · <span className="font-mono">contactHandle</span> · <span className="font-mono">receivedAt</span>
              </p>
              <p className="text-zinc-400">
                Canales: instagram_dm, instagram_comment, facebook_message, facebook_comment, whatsapp, linkedin_message, linkedin_comment, tiktok_comment, email, manual
              </p>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFile}
              className="w-full text-sm text-zinc-600 file:mr-3 file:rounded file:border file:border-zinc-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-zinc-50"
            />

            {rows.length > 0 && !result && (
              <div className="rounded-md border bg-blue-50 p-3 text-sm text-blue-700">
                {rows.length} filas — {rows.filter((r) => r.channel && VALID_CHANNELS.has(r.channel) && r.content?.trim()).length} válidas
              </div>
            )}

            {result && (
              <div className="flex items-center gap-2 rounded-md border bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {result.created} interacciones importadas correctamente.
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-md border bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />{error}
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={handleImport} disabled={rows.length === 0 || loading} className="flex-1">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Importar"}
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>Cerrar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

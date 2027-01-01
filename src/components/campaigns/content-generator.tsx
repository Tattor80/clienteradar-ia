"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sparkles, Loader2, Copy, CheckCheck } from "lucide-react"

interface Generated {
  title:      string
  body:       string
  hashtags:   string[]
  cta:        string
  format:     string
  postingTip: string
}

export function ContentGenerator() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Generated | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [platform, setPlatform] = useState("instagram")
  const [objective, setObjective] = useState("leads")
  const [funnel, setFunnel] = useState("top")
  const [tone, setTone] = useState("cercano")
  const [copied, setCopied] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

    const fd = new FormData(e.currentTarget)
    const res = await fetch("/api/ai/generate-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: fd.get("topic"),
        platform,
        objective,
        funnelStage: funnel,
        tone,
      }),
    })

    if (!res.ok) {
      setError("Error al generar contenido.")
      setLoading(false)
      return
    }

    const { data } = await res.json()
    setResult(data)
    setLoading(false)
  }

  async function copyAll() {
    if (!result) return
    const text = `${result.body}\n\n${result.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}\n\nCTA: ${result.cta}`
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <Button className="gap-2 bg-violet-600 hover:bg-violet-700" onClick={() => setOpen(true)}>
        <Sparkles className="h-4 w-4" />
        Generar contenido IA
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generador de contenido IA</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div>
              <Label htmlFor="topic">Tema o producto *</Label>
              <Input id="topic" name="topic" required className="mt-1" placeholder="Ej: consultoría de marketing digital para pymes" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Red social</Label>
                <Select value={platform} onValueChange={(v) => setPlatform(v ?? "instagram")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["instagram","facebook","linkedin","tiktok","twitter","whatsapp"].map((p) => (
                      <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Objetivo</Label>
                <Select value={objective} onValueChange={(v) => setObjective(v ?? "leads")}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="awareness">Reconocimiento</SelectItem>
                    <SelectItem value="engagement">Interacción</SelectItem>
                    <SelectItem value="leads">Captación leads</SelectItem>
                    <SelectItem value="sales">Ventas</SelectItem>
                    <SelectItem value="retention">Retención</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Etapa del embudo</Label>
                <Select value={funnel} onValueChange={(v) => setFunnel(v ?? "top")}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top">Atracción (TOFU)</SelectItem>
                    <SelectItem value="middle">Consideración (MOFU)</SelectItem>
                    <SelectItem value="bottom">Conversión (BOFU)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tono</Label>
                <Select value={tone} onValueChange={(v) => setTone(v ?? "cercano")}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="profesional">Profesional</SelectItem>
                    <SelectItem value="cercano">Cercano</SelectItem>
                    <SelectItem value="urgente">Urgente</SelectItem>
                    <SelectItem value="inspirador">Inspirador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <Button type="submit" disabled={loading} className="w-full gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? "Generando..." : "Generar publicación"}
            </Button>
          </form>

          {result && (
            <div className="mt-4 space-y-4 border-t pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-700">Resultado</p>
                <div className="flex gap-2">
                  <span className="text-xs bg-zinc-100 rounded px-2 py-0.5 capitalize">{result.format}</span>
                  <Button size="sm" variant="outline" onClick={copyAll} className="gap-1.5 text-xs">
                    {copied ? <CheckCheck className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copiado" : "Copiar todo"}
                  </Button>
                </div>
              </div>

              {result.title && (
                <div>
                  <p className="text-xs font-medium text-zinc-400 mb-1">Título interno</p>
                  <p className="text-sm font-medium">{result.title}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-zinc-400 mb-1">Texto de la publicación</p>
                <div className="rounded-md bg-zinc-50 border p-3 text-sm whitespace-pre-wrap">{result.body}</div>
              </div>

              {result.hashtags.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-zinc-400 mb-1">Hashtags</p>
                  <p className="text-sm text-indigo-600">{result.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-400 mb-1">CTA</p>
                  <p className="text-sm">{result.cta}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-400 mb-1">Consejo de publicación</p>
                  <p className="text-sm text-zinc-600">{result.postingTip}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

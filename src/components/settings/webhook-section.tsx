"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RefreshCw, Copy, CheckCheck, Eye, EyeOff } from "lucide-react"

interface Props {
  orgId:         string
  orgSlug:       string
  webhookSecret: string | null
}

export function WebhookSection({ orgId, orgSlug, webhookSecret: initial }: Props) {
  const [secret, setSecret] = useState<string | null>(initial)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState<"url" | "secret" | null>(null)
  const [showSecret, setShowSecret] = useState(false)

  const webhookUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/api/webhooks/${orgSlug}`

  async function generateSecret() {
    setLoading(true)
    const res = await fetch(`/api/organizations/${orgId}/webhook-secret`, { method: "POST" })
    if (res.ok) {
      const { data } = await res.json()
      setSecret(data.secret)
      setShowSecret(true)
    }
    setLoading(false)
  }

  async function copy(type: "url" | "secret") {
    await navigator.clipboard.writeText(type === "url" ? webhookUrl : (secret ?? ""))
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="rounded-lg border bg-white p-4 space-y-4">
      <div>
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">URL del webhook</p>
        <div className="flex gap-2">
          <Input value={webhookUrl} readOnly className="font-mono text-xs bg-zinc-50" />
          <Button variant="outline" size="sm" onClick={() => copy("url")} className="shrink-0">
            {copied === "url" ? <CheckCheck className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <p className="text-xs text-zinc-400 mt-1">
          Método: <span className="font-mono">POST</span> · Header: <span className="font-mono">Authorization: Bearer &lt;secret&gt;</span>
        </p>
      </div>

      <div>
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">Secret</p>
        {secret ? (
          <div className="flex gap-2">
            <Input
              value={showSecret ? secret : "crwh_" + "•".repeat(40)}
              readOnly
              className="font-mono text-xs bg-zinc-50"
            />
            <Button variant="outline" size="sm" onClick={() => setShowSecret((v) => !v)} className="shrink-0">
              {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => copy("secret")} className="shrink-0">
              {copied === "secret" ? <CheckCheck className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-zinc-400">No hay secret generado aún.</p>
        )}
      </div>

      <Button
        size="sm"
        variant="outline"
        disabled={loading}
        onClick={generateSecret}
        className="gap-2 text-zinc-600"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        {secret ? "Rotar secret" : "Generar secret"}
      </Button>

      <div className="rounded-md bg-zinc-50 border p-3 text-xs text-zinc-600 space-y-1">
        <p className="font-medium">Payload esperado:</p>
        <pre className="text-xs">{JSON.stringify({ channel: "instagram_dm", content: "Hola, me interesa el producto", direction: "inbound", contactHandle: "@usuario", contactName: "Nombre", externalId: "msg_123" }, null, 2)}</pre>
      </div>
    </div>
  )
}

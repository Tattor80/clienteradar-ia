"use client"
import { useState } from "react"
import Link from "next/link"
import type { SocialAccount } from "@/types"
import { WhatsAppConnectForm } from "@/components/settings/whatsapp-connect-form"

type Account = Pick<SocialAccount, "id" | "platform" | "handle" | "displayName" | "status">

const PLATFORM_LABEL: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  tiktok: "TikTok",
  twitter: "X / Twitter",
  other: "Otro",
}

const PLATFORM_EMOJI: Record<string, string> = {
  instagram: "📸",
  facebook: "🔵",
  linkedin: "💼",
  whatsapp: "💬",
  tiktok: "🎵",
  twitter: "🐦",
  other: "🔗",
}

const STATUS_COLOR: Record<string, string> = {
  active: "text-emerald-600 bg-emerald-50",
  inactive: "text-zinc-500 bg-zinc-100",
  error: "text-red-600 bg-red-50",
}

const STATUS_LABEL: Record<string, string> = {
  active: "Activa",
  inactive: "Inactiva",
  error: "Error",
}

export function SocialAccountsSection({
  accounts: initial,
  canEdit,
  metaConfigured,
  linkedinConfigured,
}: {
  accounts: Account[]
  canEdit: boolean
  metaConfigured: boolean
  linkedinConfigured: boolean
}) {
  const [accounts, setAccounts] = useState(initial)
  const [disconnecting, setDisconnecting] = useState<string | null>(null)

  async function disconnect(id: string) {
    setDisconnecting(id)
    await fetch(`/api/social-accounts/${id}`, { method: "DELETE" })
    setAccounts((prev) => prev.filter((a) => a.id !== id))
    setDisconnecting(null)
  }

  return (
    <div className="space-y-4">
      {/* Connected accounts */}
      {accounts.length > 0 ? (
        <div className="rounded-lg border bg-white overflow-hidden">
          <ul className="divide-y">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-xl">{PLATFORM_EMOJI[a.platform] ?? "🔗"}</span>
                  <div>
                    <p className="text-sm font-medium">
                      {a.displayName ?? a.handle}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {PLATFORM_LABEL[a.platform]} · @{a.handle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[a.status]}`}>
                    {STATUS_LABEL[a.status]}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => disconnect(a.id)}
                      disabled={disconnecting === a.id}
                      className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                    >
                      {disconnecting === a.id ? "Desconectando…" : "Desconectar"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-zinc-400">
          No hay cuentas conectadas. Conéctalas a continuación o usa webhooks para integrar cualquier plataforma.
        </p>
      )}

      {/* OAuth connect buttons */}
      {canEdit && (metaConfigured || linkedinConfigured) && (
        <div className="flex flex-wrap gap-2">
          {metaConfigured && (
            <Link
              href="/api/auth/social/meta"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-zinc-50 transition-colors"
            >
              <span>🔵</span> Conectar Facebook / Instagram
            </Link>
          )}
          {linkedinConfigured && (
            <Link
              href="/api/auth/social/linkedin"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-zinc-50 transition-colors"
            >
              <span>💼</span> Conectar LinkedIn
            </Link>
          )}
        </div>
      )}

      {canEdit && <WhatsAppConnectForm />}

      {/* Hint when no credentials are configured */}
      {canEdit && !metaConfigured && !linkedinConfigured && (
        <div className="rounded-md bg-zinc-50 border px-4 py-3 text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-zinc-700">Conexión directa no configurada</p>
          <p>
            Para conectar Meta (Facebook/Instagram) añade{" "}
            <code className="bg-zinc-200 px-1 rounded">META_APP_ID</code> y{" "}
            <code className="bg-zinc-200 px-1 rounded">META_APP_SECRET</code> en tu{" "}
            <code className="bg-zinc-200 px-1 rounded">.env</code>.
          </p>
          <p>
            Para LinkedIn añade{" "}
            <code className="bg-zinc-200 px-1 rounded">LINKEDIN_CLIENT_ID</code> y{" "}
            <code className="bg-zinc-200 px-1 rounded">LINKEDIN_CLIENT_SECRET</code>.
          </p>
          <p className="text-zinc-400">
            Sin credenciales puedes igualmente recibir interacciones via Webhook inbound (n8n, Zapier).
          </p>
        </div>
      )}
    </div>
  )
}

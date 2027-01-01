import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { InboxActions } from "@/components/inbox/inbox-actions"
import { ReplyComposer } from "@/components/inbox/reply-composer"
import { BulkAnalyzeButton } from "@/components/interactions/bulk-analyze-button"
import Link from "next/link"

export const metadata: Metadata = { title: "Bandeja Inteligente" }

const intentLabel: Record<string, string> = {
  purchase_interest: "Interés de compra", price_inquiry: "Consulta precio",
  support_request: "Soporte", complaint: "Queja", general_question: "Consulta general",
  spam: "Spam", compliment: "Cumplido", referral: "Referido", unknown: "Sin clasificar",
}

const urgencyColor: Record<string, string> = {
  high: "text-red-600 bg-red-50", medium: "text-amber-600 bg-amber-50", low: "text-zinc-500 bg-zinc-100",
}
const urgencyLabel: Record<string, string> = { high: "Urgente", medium: "Media", low: "Baja" }

export default async function InboxPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const [interactions, unanalyzedCount] = org
    ? await Promise.all([
        prisma.interaction.findMany({
          where:   { organizationId: org.id, handledAt: null, direction: "inbound" },
          include: { contact: true, analysis: true, socialAccount: { select: { id: true } } },
          orderBy: [{ analysis: { urgency: "asc" } }, { receivedAt: "desc" }],
          take:    100,
        }),
        prisma.interaction.count({
          where: { organizationId: org.id, direction: "inbound", analysis: null },
        }),
      ])
    : [[], 0]

  return (
    <>
      <Header title="Bandeja Inteligente" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-zinc-500">{interactions.length} mensajes sin gestionar</p>
          <BulkAnalyzeButton unanalyzedCount={unanalyzedCount} />
        </div>

        {interactions.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            No hay mensajes pendientes.
          </div>
        ) : (
          <div className="space-y-3">
            {interactions.map((i) => (
              <div key={i.id} className="rounded-lg border bg-white p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {i.contact ? (
                        <Link href={`/contacts/${i.contact.id}`} className="font-medium text-sm hover:text-indigo-600">
                          {i.contact.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-sm text-zinc-500">Sin contacto</span>
                      )}
                      <span className="text-xs text-zinc-400 capitalize">{i.channel.replace(/_/g, " ")}</span>
                    </div>
                    <p className="text-sm text-zinc-700">{i.content}</p>

                    {i.analysis && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-zinc-500">{intentLabel[i.analysis.intent] ?? i.analysis.intent}</span>
                        {i.analysis.buyingSignal && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            Señal de compra
                          </span>
                        )}
                        {i.analysis.suggestedAction && (
                          <span className="text-xs text-indigo-600 truncate max-w-xs">{i.analysis.suggestedAction}</span>
                        )}
                      </div>
                    )}

                    <InboxActions
                      interactionId={i.id}
                      contactId={i.contactId}
                      suggestedReply={i.analysis?.suggestedReply ?? null}
                    />
                    <ReplyComposer
                      interactionId={i.id}
                      suggestedReply={i.analysis?.suggestedReply ?? null}
                      canReply={Boolean(i.socialAccount) && ["instagram_dm", "facebook_message", "instagram_comment", "facebook_comment", "whatsapp"].includes(i.channel)}
                    />
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {i.analysis && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${urgencyColor[i.analysis.urgency]}`}>
                        {urgencyLabel[i.analysis.urgency]}
                      </span>
                    )}
                    <span className="text-xs text-zinc-400">
                      {i.receivedAt.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  )
}

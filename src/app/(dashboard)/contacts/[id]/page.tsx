import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { InteractionSheet } from "@/components/interactions/interaction-sheet"
import { SummarizeButton } from "@/components/contacts/summarize-button"
import { NextActionButton } from "@/components/contacts/next-action-button"
import { ContactEditSheet } from "@/components/contacts/contact-edit-sheet"
import { EnrichButton } from "@/components/contacts/enrich-button"
import { TaskSheet } from "@/components/tasks/task-sheet"
import { TaskList } from "@/components/tasks/task-list"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import {
  User, Building2, Mail, Phone, Hash, Star,
  MessageSquare, TrendingUp, Calendar, Zap, CheckSquare,
} from "lucide-react"

export const metadata: Metadata = { title: "Ficha de contacto" }

const intentLabel: Record<string, string> = {
  purchase_interest: "Interés de compra", price_inquiry: "Consulta precio",
  support_request: "Soporte", complaint: "Queja", general_question: "Consulta",
  spam: "Spam", compliment: "Cumplido", referral: "Referido", unknown: "—",
}

const temperatureStyle: Record<string, { bg: string; label: string }> = {
  cold: { bg: "bg-blue-50 text-blue-700 border-blue-200",   label: "Frío" },
  warm: { bg: "bg-amber-50 text-amber-700 border-amber-200", label: "Tibio" },
  hot:  { bg: "bg-red-50 text-red-700 border-red-200",       label: "Caliente" },
}

const stageLabel: Record<string, string> = {
  new: "Nueva", contacted: "Contactado", qualified: "Calificado",
  proposal: "Propuesta", negotiation: "Negociación", won: "Ganada", lost: "Perdida",
}

export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const { id } = await params
  const orgId = session?.user.organizationId

  if (!orgId) notFound()
  const org = await getOrg(session!.user.id, orgId)
  if (!org) notFound()

  const contact = await prisma.contact.findFirst({
    where: { id, organizationId: org.id },
  })
  if (!contact) notFound()

  const [interactions, opportunities, tasks] = await Promise.all([
    prisma.interaction.findMany({
      where: { contactId: id, organizationId: org.id },
      include: { analysis: true, publication: { select: { id: true, title: true } } },
      orderBy: { receivedAt: "desc" },
      take: 30,
    }),
    prisma.opportunity.findMany({
      where: { contactId: id, organizationId: org.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.task.findMany({
      where: { contactId: id, organizationId: org.id },
      include: { opportunity: { select: { id: true, title: true } } },
      orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    }),
  ])

  const tempStyle = temperatureStyle[contact.leadTemperature] ?? temperatureStyle.cold
  const latestAnalysis = interactions.find((i) => i.analysis)?.analysis

  return (
    <>
      <Header title="Ficha 360" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full">
        {/* ── Header del contacto ── */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100">
                <User className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{contact.name}</h2>
                {contact.company && <p className="text-sm text-zinc-500">{contact.company}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <Badge className={`border ${tempStyle.bg}`}>{tempStyle.label}</Badge>
              <Badge variant="outline" className="gap-1">
                <Star className="h-3 w-3 text-amber-500" />
                Score {contact.score}/100
              </Badge>
              {contact.sourcePlatform && (
                <Badge variant="outline" className="capitalize">{contact.sourcePlatform}</Badge>
              )}
              {contact.sourceHandle && (
                <Badge variant="outline">{contact.sourceHandle}</Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <ContactEditSheet contact={{
              id:      contact.id,
              name:    contact.name,
              company: contact.company,
              email:   contact.email,
              phone:   contact.phone,
              status:  contact.status,
            }} />
            <SummarizeButton contactId={contact.id} />
            <NextActionButton contactId={contact.id} />
            <EnrichButton contactId={contact.id} />
            <InteractionSheet contacts={[]} defaultContactId={contact.id} />
            <TaskSheet defaultContactId={contact.id} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* ── Columna izquierda: datos + IA ── */}
          <div className="space-y-4">
            {/* Datos de contacto */}
            <div className="rounded-lg border bg-white p-4">
              <h3 className="text-sm font-semibold mb-3">Datos de contacto</h3>
              <ul className="space-y-2 text-sm text-zinc-600">
                {contact.email && (
                  <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0" />{contact.email}</li>
                )}
                {contact.phone && (
                  <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0" />{contact.phone}</li>
                )}
                {contact.sourceHandle && (
                  <li className="flex items-center gap-2"><Hash className="h-3.5 w-3.5 shrink-0" />{contact.sourceHandle}</li>
                )}
                {contact.company && (
                  <li className="flex items-center gap-2"><Building2 className="h-3.5 w-3.5 shrink-0" />{contact.company}</li>
                )}
              </ul>
            </div>

            {/* Resumen IA */}
            {contact.summary && (
              <div className="rounded-lg border bg-indigo-50 p-4">
                <h3 className="text-sm font-semibold text-indigo-700 mb-2 flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5" /> Resumen IA
                </h3>
                <p className="text-sm text-indigo-800">{contact.summary}</p>
              </div>
            )}

            {/* Última señal IA */}
            {latestAnalysis && (
              <div className="rounded-lg border bg-white p-4">
                <h3 className="text-sm font-semibold mb-3">Última señal IA</h3>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Intención</dt>
                    <dd className="font-medium">{intentLabel[latestAnalysis.intent]}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Urgencia</dt>
                    <dd className={`font-medium capitalize ${latestAnalysis.urgency === "high" ? "text-red-600" : latestAnalysis.urgency === "medium" ? "text-amber-600" : "text-zinc-500"}`}>
                      {latestAnalysis.urgency === "high" ? "Alta" : latestAnalysis.urgency === "medium" ? "Media" : "Baja"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Señal de compra</dt>
                    <dd className={latestAnalysis.buyingSignal ? "text-emerald-600 font-semibold" : "text-zinc-400"}>
                      {latestAnalysis.buyingSignal ? "Sí" : "No"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Confianza</dt>
                    <dd>{Math.round(latestAnalysis.confidence * 100)}%</dd>
                  </div>
                </dl>
                {latestAnalysis.suggestedAction && (
                  <>
                    <Separator className="my-3" />
                    <p className="text-xs text-zinc-500 font-medium">Próxima acción</p>
                    <p className="text-sm mt-0.5">{latestAnalysis.suggestedAction}</p>
                  </>
                )}
              </div>
            )}

            {/* Oportunidades */}
            <div className="rounded-lg border bg-white p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" /> Oportunidades ({opportunities.length})
              </h3>
              {opportunities.length === 0 ? (
                <p className="text-sm text-zinc-400">Sin oportunidades aún.</p>
              ) : (
                <ul className="space-y-2">
                  {opportunities.map((opp) => (
                    <li key={opp.id} className="text-sm">
                      <p className="font-medium">{opp.title}</p>
                      <p className="text-xs text-zinc-500">{stageLabel[opp.stage]} · {opp.valueEstimated ? `${Number(opp.valueEstimated).toLocaleString("es-ES")} €` : "sin valor"}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Tareas */}
            <div className="rounded-lg border bg-white p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1">
                <CheckSquare className="h-3.5 w-3.5" /> Tareas ({tasks.length})
              </h3>
              {tasks.length === 0 ? (
                <p className="text-sm text-zinc-400">Sin tareas.</p>
              ) : (
                <TaskList tasks={tasks.map(t => ({ ...t, contact: null }))} />
              )}
            </div>
          </div>

          {/* ── Historial de interacciones ── */}
          <div className="lg:col-span-2">
            <div className="rounded-lg border bg-white">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <h3 className="text-sm font-semibold flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" /> Historial ({interactions.length})
                </h3>
              </div>

              {interactions.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-400">
                  No hay interacciones registradas.
                </div>
              ) : (
                <ul className="divide-y">
                  {interactions.map((i) => (
                    <li key={i.id} className="p-4 hover:bg-zinc-50">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium capitalize text-zinc-500">{i.channel.replace(/_/g, " ")}</span>
                            <span className={`text-xs rounded-full px-1.5 py-0.5 ${i.direction === "inbound" ? "bg-blue-50 text-blue-600" : "bg-zinc-100 text-zinc-500"}`}>
                              {i.direction === "inbound" ? "Entrante" : "Saliente"}
                            </span>
                            {i.analysis?.buyingSignal && (
                              <span className="text-xs rounded-full px-1.5 py-0.5 bg-emerald-50 text-emerald-700 font-medium">Señal de compra</span>
                            )}
                          </div>
                          <p className="text-sm text-zinc-700">{i.content}</p>
                          {i.analysis?.suggestedReply && (
                            <div className="mt-2 rounded bg-indigo-50 p-2 text-xs text-indigo-700">
                              <span className="font-medium">Respuesta sugerida: </span>
                              {i.analysis.suggestedReply}
                            </div>
                          )}
                          {i.publication?.title && (
                            <p className="text-xs text-zinc-400 mt-1">Desde publicación: {i.publication.title}</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs text-zinc-400 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {i.receivedAt.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" })}
                          </p>
                          {i.analysis && (
                            <p className="text-xs text-zinc-400 mt-0.5">{intentLabel[i.analysis.intent]}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  )
}

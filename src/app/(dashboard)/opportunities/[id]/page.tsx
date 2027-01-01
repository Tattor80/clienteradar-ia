import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { TaskSheet } from "@/components/tasks/task-sheet"
import { TaskList } from "@/components/tasks/task-list"
import { OpportunityEditSheet } from "@/components/opportunities/opportunity-edit-sheet"
import Link from "next/link"
import { User, TrendingUp, Calendar, MessageSquare, ArrowLeft } from "lucide-react"

export const metadata: Metadata = { title: "Oportunidad" }

const stageLabel: Record<string, string> = {
  new: "Nueva", contacted: "Contactado", qualified: "Calificado",
  proposal: "Propuesta", negotiation: "Negociación", won: "Ganada", lost: "Perdida",
}
const stageColor: Record<string, string> = {
  new: "bg-zinc-100 text-zinc-600", contacted: "bg-blue-50 text-blue-700",
  qualified: "bg-violet-50 text-violet-700", proposal: "bg-amber-50 text-amber-700",
  negotiation: "bg-orange-50 text-orange-700", won: "bg-emerald-50 text-emerald-700",
  lost: "bg-red-50 text-red-600",
}
const intentLabel: Record<string, string> = {
  purchase_interest: "Interés de compra", price_inquiry: "Consulta precio",
  support_request: "Soporte", complaint: "Queja", general_question: "Consulta",
  spam: "Spam", compliment: "Cumplido", referral: "Referido", unknown: "—",
}

export default async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const { id } = await params
  const orgId = session?.user.organizationId
  if (!orgId) notFound()

  const org = await getOrg(session!.user.id, orgId)
  if (!org) notFound()

  const opp = await prisma.opportunity.findFirst({
    where: { id, organizationId: org.id },
    include: { contact: true, owner: { select: { id: true, name: true } } },
  })
  if (!opp) notFound()

  const [tasks, interactions] = await Promise.all([
    prisma.task.findMany({
      where: { opportunityId: id, organizationId: org.id },
      include: { contact: { select: { id: true, name: true } } },
      orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    }),
    prisma.interaction.findMany({
      where: { organizationId: org.id, contactId: opp.contactId },
      include: { analysis: true },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ])

  return (
    <>
      <Header title="Oportunidad" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6">

        {/* Breadcrumb */}
        <Link href="/opportunities" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-indigo-600">
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al pipeline
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-bold">{opp.title}</h2>
              <Badge className={`${stageColor[opp.stage]} text-xs`}>
                {stageLabel[opp.stage]}
              </Badge>
              <span className="text-sm text-zinc-500">{opp.probability}%</span>
            </div>
            {opp.serviceInterest && (
              <p className="text-sm text-zinc-500 mt-1">{opp.serviceInterest}</p>
            )}
            {opp.valueEstimated && (
              <p className="text-lg font-bold text-emerald-600 mt-1">
                {Number(opp.valueEstimated).toLocaleString("es-ES")} €
              </p>
            )}
          </div>
          <OpportunityEditSheet opp={{
            id:              opp.id,
            title:           opp.title,
            serviceInterest: opp.serviceInterest ?? "",
            valueEstimated:  opp.valueEstimated ? Number(opp.valueEstimated) : null,
            probability:     opp.probability,
            stage:           opp.stage,
            nextAction:      opp.nextAction ?? "",
          }} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: info */}
          <div className="space-y-4">
            {/* Contacto */}
            <div className="rounded-lg border bg-white p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1">
                <User className="h-3.5 w-3.5" /> Contacto
              </h3>
              <Link href={`/contacts/${opp.contact.id}`} className="hover:text-indigo-600">
                <p className="text-sm font-medium">{opp.contact.name}</p>
                {opp.contact.company && <p className="text-xs text-zinc-500">{opp.contact.company}</p>}
              </Link>
              <p className="text-xs text-zinc-400 mt-1">
                Score: {opp.contact.score} · {opp.contact.leadTemperature === "hot" ? "🔥 Caliente" : opp.contact.leadTemperature === "warm" ? "Tibio" : "Frío"}
              </p>
            </div>

            {/* Detalles */}
            <div className="rounded-lg border bg-white p-4 space-y-2">
              <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" /> Detalles
              </h3>
              {opp.sourcePlatform && (
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Origen</span>
                  <span className="capitalize">{opp.sourcePlatform}</span>
                </div>
              )}
              {opp.owner && (
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Responsable</span>
                  <span>{opp.owner.name}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Creada</span>
                <span>{opp.createdAt.toLocaleDateString("es-ES")}</span>
              </div>
            </div>

            {/* Próxima acción */}
            {opp.nextAction && (
              <div className="rounded-lg border bg-amber-50 border-amber-100 p-4">
                <h3 className="text-xs font-semibold text-amber-700 mb-1 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Próxima acción
                </h3>
                <p className="text-sm text-amber-800">{opp.nextAction}</p>
                {opp.nextActionAt && (
                  <p className="text-xs text-amber-600 mt-1">
                    {opp.nextActionAt.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" })}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right: tasks + interactions */}
          <div className="lg:col-span-2 space-y-6">
            {/* Tareas */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold flex items-center gap-1">
                  Tareas ({tasks.length})
                </h3>
                <TaskSheet defaultOpportunityId={opp.id} defaultContactId={opp.contactId} />
              </div>
              {tasks.length === 0
                ? <p className="text-sm text-zinc-400">Sin tareas.</p>
                : <TaskList tasks={tasks} />
              }
            </div>

            <Separator />

            {/* Interacciones del contacto */}
            <div>
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                Interacciones del contacto ({interactions.length})
              </h3>
              {interactions.length === 0
                ? <p className="text-sm text-zinc-400">Sin interacciones registradas.</p>
                : (
                  <ul className="space-y-2">
                    {interactions.map((i) => (
                      <li key={i.id} className="rounded-lg border bg-white p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="text-xs text-zinc-400 capitalize">{i.channel.replace(/_/g, " ")}</span>
                              {i.analysis?.buyingSignal && (
                                <span className="text-xs rounded-full bg-emerald-50 text-emerald-700 px-1.5 py-0.5 font-medium">Señal de compra</span>
                              )}
                            </div>
                            <p className="text-sm text-zinc-700">{i.content}</p>
                            {i.analysis?.intent && (
                              <p className="text-xs text-zinc-400 mt-1">{intentLabel[i.analysis.intent]}</p>
                            )}
                          </div>
                          <span className="text-xs text-zinc-400 shrink-0">
                            {i.receivedAt.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              }
            </div>
          </div>
        </div>
      </main>
    </>
  )
}

import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { OnboardingChecklist } from "@/components/dashboard/onboarding-checklist"
import { AlertsPanel } from "@/components/dashboard/alerts-panel"
import Link from "next/link"
import { Users, MessageSquare, TrendingUp, Inbox, Flame, ExternalLink } from "lucide-react"

export const metadata: Metadata = { title: "Dashboard" }

const PIPELINE_STAGES = [
  { key: "new",         label: "Nueva",        color: "bg-zinc-200" },
  { key: "contacted",   label: "Contactado",   color: "bg-blue-300" },
  { key: "qualified",   label: "Calificado",   color: "bg-violet-300" },
  { key: "proposal",    label: "Propuesta",    color: "bg-amber-300" },
  { key: "negotiation", label: "Negociación",  color: "bg-orange-400" },
] as const

export default async function DashboardPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  if (!org) {
    return (
      <>
        <Header title="Dashboard" userName={session?.user?.name ?? undefined} />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="rounded-lg border border-dashed p-12 text-center">
            <p className="text-zinc-500 text-sm">
              Aún no perteneces a ninguna organización.{" "}
              <a href="/settings" className="text-indigo-600 font-medium hover:underline">Configura una aquí.</a>
            </p>
          </div>
        </main>
      </>
    )
  }

  const now = new Date()

  const [
    contacts, interactions, opportunities, unhandledInbox,
    urgentInbox, hotLeads, overdueTasks, analyzed,
    pipelineCounts, recentInteractions, topHotLeads,
  ] = await Promise.all([
    prisma.contact.count({ where: { organizationId: org.id } }),
    prisma.interaction.count({ where: { organizationId: org.id } }),
    prisma.opportunity.count({ where: { organizationId: org.id, stage: { notIn: ["won","lost"] } } }),
    prisma.interaction.count({ where: { organizationId: org.id, handledAt: null, direction: "inbound" } }),
    prisma.interaction.count({ where: { organizationId: org.id, handledAt: null, direction: "inbound", analysis: { urgency: "high" } } }),
    prisma.contact.count({ where: { organizationId: org.id, leadTemperature: "hot" } }),
    prisma.task.count({ where: { organizationId: org.id, status: { in: ["pending","in_progress"] }, dueAt: { lt: now } } }),
    prisma.interactionAnalysis.count({ where: { interaction: { organizationId: org.id } } }),
    // Pipeline counts per stage
    Promise.all(
      PIPELINE_STAGES.map((s) =>
        prisma.opportunity.count({ where: { organizationId: org.id, stage: s.key } })
      )
    ),
    // Recent interactions (last 5)
    prisma.interaction.findMany({
      where:   { organizationId: org.id },
      include: { contact: { select: { id: true, name: true } }, analysis: true },
      orderBy: { receivedAt: "desc" },
      take:    5,
    }),
    // Top hot leads
    prisma.contact.findMany({
      where:   { organizationId: org.id, leadTemperature: "hot" },
      orderBy: { score: "desc" },
      take:    3,
      select:  { id: true, name: true, company: true, score: true },
    }),
  ])

  const wonValue = await prisma.opportunity.aggregate({
    where: { organizationId: org.id, stage: "won" },
    _sum:  { valueEstimated: true },
  })
  const totalWonValue = Number(wonValue._sum.valueEstimated ?? 0)

  const isNew = contacts === 0 && interactions === 0 && opportunities === 0

  const stats = [
    { label: "Contactos",             value: contacts,       icon: Users,         color: "text-blue-600",   href: "/contacts" },
    { label: "Interacciones",         value: interactions,   icon: MessageSquare, color: "text-violet-600", href: "/interactions" },
    { label: "Oportunidades activas", value: opportunities,  icon: TrendingUp,    color: "text-emerald-600",href: "/opportunities" },
    { label: "Sin gestionar",         value: unhandledInbox, icon: Inbox,         color: "text-orange-600", href: "/inbox" },
  ]

  return (
    <>
      <Header title="Dashboard" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 space-y-6">

        <AlertsPanel urgentInbox={urgentInbox} hotLeads={hotLeads} overdueTasksCount={overdueTasks} />

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, color, href }) => (
            <Link key={label} href={href}>
              <Card className="hover:shadow-sm transition-shadow cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-zinc-500">{label}</CardTitle>
                  <Icon className={`h-4 w-4 ${color}`} />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{value}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {isNew ? (
          <OnboardingChecklist counts={{ contacts, publications: 0, interactions, analyzed, opportunities }} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Pipeline */}
            <div className="lg:col-span-2 rounded-lg border bg-white p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-zinc-700">Pipeline activo</h3>
                {totalWonValue > 0 && (
                  <span className="text-sm font-semibold text-emerald-600">
                    {totalWonValue.toLocaleString("es-ES")} € ganados
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {PIPELINE_STAGES.map((stage, i) => {
                  const count = pipelineCounts[i]
                  const pct   = opportunities > 0 ? Math.round((count / opportunities) * 100) : 0
                  return (
                    <div key={stage.key} className="flex items-center gap-3">
                      <span className="text-xs text-zinc-500 w-24 shrink-0">{stage.label}</span>
                      <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${stage.color} transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-zinc-600 w-6 text-right">{count}</span>
                    </div>
                  )
                })}
              </div>
              <Link href="/opportunities" className="inline-flex items-center gap-1 text-xs text-indigo-500 hover:underline mt-4">
                Ver kanban completo <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {/* Right column */}
            <div className="space-y-4">
              {/* Hot leads */}
              {topHotLeads.length > 0 && (
                <div className="rounded-lg border bg-white p-4">
                  <h3 className="text-sm font-semibold text-zinc-700 mb-3 flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-red-500" /> Leads calientes
                  </h3>
                  <ul className="space-y-2">
                    {topHotLeads.map((c) => (
                      <li key={c.id}>
                        <Link href={`/contacts/${c.id}`} className="flex items-center justify-between hover:text-indigo-600">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{c.name}</p>
                            {c.company && <p className="text-xs text-zinc-400 truncate">{c.company}</p>}
                          </div>
                          <span className="text-xs font-bold text-indigo-600 ml-2 shrink-0">{c.score}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href="/contacts" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-indigo-500 mt-3">
                    Ver todos los contactos <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              )}

              {/* Recent interactions */}
              {recentInteractions.length > 0 && (
                <div className="rounded-lg border bg-white p-4">
                  <h3 className="text-sm font-semibold text-zinc-700 mb-3">Actividad reciente</h3>
                  <ul className="space-y-2">
                    {recentInteractions.map((i) => (
                      <li key={i.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {i.contact?.name ?? <span className="text-zinc-400">Sin contacto</span>}
                          </p>
                          <p className="text-xs text-zinc-500 line-clamp-1">{i.content}</p>
                        </div>
                        {i.analysis?.buyingSignal && (
                          <span className="text-xs rounded-full bg-emerald-50 text-emerald-600 px-1.5 py-0.5 shrink-0 font-medium">SC</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <Link href="/inbox" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-indigo-500 mt-3">
                    Abrir bandeja <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  )
}

import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { OpportunityCard } from "@/components/opportunities/opportunity-card"
import { Trophy, XCircle } from "lucide-react"

export const metadata: Metadata = { title: "Oportunidades" }

const PIPELINE_STAGES = [
  { key: "new",         label: "Nueva" },
  { key: "contacted",   label: "Contactado" },
  { key: "qualified",   label: "Calificado" },
  { key: "proposal",    label: "Propuesta" },
  { key: "negotiation", label: "Negociación" },
] as const

export default async function OpportunitiesPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const opportunities = org
    ? await prisma.opportunity.findMany({
        where: { organizationId: org.id },
        include: { contact: { select: { id: true, name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 200,
      })
    : []

  const active = opportunities.filter((o) => o.stage !== "won" && o.stage !== "lost")
  const won    = opportunities.filter((o) => o.stage === "won")
  const lost   = opportunities.filter((o) => o.stage === "lost")

  const wonValue  = won.reduce((s, o) => s + Number(o.valueEstimated ?? 0), 0)
  const lostValue = lost.reduce((s, o) => s + Number(o.valueEstimated ?? 0), 0)

  const byStage = Object.fromEntries(
    PIPELINE_STAGES.map(({ key }) => [key, active.filter((o) => o.stage === key)])
  )

  return (
    <>
      <Header title="Oportunidades" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-auto p-6">
        {/* Summary bar */}
        <div className="mb-5 flex gap-4 flex-wrap">
          <div className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm">
            <span className="text-zinc-500">Activas</span>
            <span className="font-semibold">{active.length}</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border bg-emerald-50 px-4 py-2 text-sm">
            <Trophy className="h-3.5 w-3.5 text-emerald-600" />
            <span className="text-emerald-700">{won.length} ganadas</span>
            {wonValue > 0 && <span className="font-semibold text-emerald-700">{wonValue.toLocaleString("es-ES")} €</span>}
          </div>
          <div className="flex items-center gap-2 rounded-lg border bg-red-50 px-4 py-2 text-sm">
            <XCircle className="h-3.5 w-3.5 text-red-500" />
            <span className="text-red-600">{lost.length} perdidas</span>
            {lostValue > 0 && <span className="font-semibold text-red-600">{lostValue.toLocaleString("es-ES")} €</span>}
          </div>
        </div>

        {/* Kanban */}
        <div className="flex gap-3 min-w-max pb-4">
          {PIPELINE_STAGES.map(({ key, label }) => (
            <div key={key} className="w-56 shrink-0">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                  {byStage[key]?.length ?? 0}
                </span>
              </div>
              <div className="space-y-2">
                {(byStage[key] ?? []).map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    id={opp.id}
                    title={opp.title}
                    contactName={opp.contact.name}
                    valueEstimated={opp.valueEstimated ? Number(opp.valueEstimated) : null}
                    stage={opp.stage as never}
                    probability={opp.probability}
                  />
                ))}
                {(byStage[key] ?? []).length === 0 && (
                  <div className="rounded-lg border border-dashed p-4 text-center text-xs text-zinc-300">
                    Sin oportunidades
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </>
  )
}

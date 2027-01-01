import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { WeeklyReportButton } from "@/components/reports/weekly-report-button"
import { PdfDownloadButton } from "@/components/reports/pdf-download-button"
import { XCircle, TrendingDown, BarChart3, Sparkles } from "lucide-react"
import Link from "next/link"

export const metadata: Metadata = { title: "Informes" }

export default async function ReportsPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const [lostOpps, topPublications, conversionStats] = org
    ? await Promise.all([
        // Oportunidades perdidas
        prisma.opportunity.findMany({
          where: { organizationId: org.id, stage: "lost" },
          include: { contact: { select: { id: true, name: true } } },
          orderBy: { updatedAt: "desc" },
          take: 20,
        }),
        // Top publicaciones por leads generados
        prisma.publication.findMany({
          where: { organizationId: org.id },
          include: { metrics: { orderBy: { metricDate: "desc" }, take: 1 } },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        // Stats globales
        Promise.all([
          prisma.opportunity.count({ where: { organizationId: org.id, stage: "won" } }),
          prisma.opportunity.count({ where: { organizationId: org.id, stage: "lost" } }),
          prisma.opportunity.count({ where: { organizationId: org.id, stage: { notIn: ["won","lost"] } } }),
          prisma.contact.aggregate({ where: { organizationId: org.id }, _sum: { score: true }, _count: true }),
          prisma.interaction.count({ where: { organizationId: org.id, analysis: { buyingSignal: true } } }),
        ]),
      ])
    : [[], [], [0, 0, 0, { _sum: { score: null }, _count: 0 }, 0]]

  const [won, lost, active, contactStats, buyingSignals] = conversionStats as [number, number, number, { _sum: { score: number | null }; _count: number }, number]

  const winRate = (won + lost) > 0 ? Math.round((won / (won + lost)) * 100) : 0
  const avgScore = contactStats._count > 0
    ? Math.round((contactStats._sum.score ?? 0) / contactStats._count)
    : 0

  const totalLostValue = lostOpps.reduce((s, o) => s + Number(o.valueEstimated ?? 0), 0)

  return (
    <>
      <Header title="Informes" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 space-y-8 max-w-5xl mx-auto w-full">

        <div className="flex justify-end">
          <PdfDownloadButton />
        </div>

        {/* Informe semanal IA */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-700">Informe semanal accionable</h2>
          </div>
          <WeeklyReportButton />
        </section>

        <Separator />

        {/* KPIs globales */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">Resumen general</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-zinc-400">Win rate</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-600">{winRate}%</p>
                <p className="text-xs text-zinc-400">{won} ganadas / {lost} perdidas</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-zinc-400">Activas en pipeline</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{active}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-zinc-400">Score medio contactos</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{avgScore}<span className="text-sm text-zinc-400">/100</span></p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-zinc-400">Señales de compra IA</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-indigo-600">{buyingSignals}</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator />

        {/* Radar de oportunidades perdidas */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <TrendingDown className="h-4 w-4 text-red-500" />
            <h2 className="text-sm font-semibold text-zinc-700">Radar de oportunidades perdidas</h2>
            {totalLostValue > 0 && (
              <span className="ml-auto text-sm font-semibold text-red-600">
                {totalLostValue.toLocaleString("es-ES")} € en juego
              </span>
            )}
          </div>

          {lostOpps.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-zinc-400">
              Sin oportunidades perdidas. ¡Sigue así!
            </div>
          ) : (
            <div className="rounded-lg border bg-white overflow-hidden">
              <table className="w-full text-sm">
                <thead className="border-b bg-zinc-50">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Oportunidad</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Contacto</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Plataforma</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Valor</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {lostOpps.map((o) => (
                    <tr key={o.id} className="hover:bg-zinc-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                          <span className="font-medium">{o.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/contacts/${o.contact.id}`} className="text-indigo-600 hover:underline">
                          {o.contact.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-zinc-500 capitalize">{o.sourcePlatform ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-medium text-red-600">
                        {o.valueEstimated ? `${Number(o.valueEstimated).toLocaleString("es-ES")} €` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-zinc-400">
                        {o.updatedAt.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <Separator />

        {/* ROI por publicación */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-700">ROI conversacional por publicación</h2>
          </div>

          {topPublications.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-zinc-400">
              Crea publicaciones y registra métricas para ver el ROI.
            </div>
          ) : (
            <div className="rounded-lg border bg-white overflow-hidden">
              <table className="w-full text-sm">
                <thead className="border-b bg-zinc-50">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Publicación</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Impresiones</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Mensajes</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Leads</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Oportunidades</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {topPublications.map((p) => {
                    const m = p.metrics[0]
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50">
                        <td className="px-4 py-3 font-medium max-w-xs truncate">{p.title ?? p.body.slice(0, 50)}</td>
                        <td className="px-4 py-3 text-right text-zinc-500">{m?.impressions ?? 0}</td>
                        <td className="px-4 py-3 text-right text-zinc-500">{m?.messagesGenerated ?? 0}</td>
                        <td className="px-4 py-3 text-right font-semibold text-blue-600">{m?.leadsGenerated ?? 0}</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-600">{m?.opportunitiesGenerated ?? 0}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  )
}

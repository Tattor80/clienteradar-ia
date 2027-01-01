import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { MetricsForm } from "@/components/publications/metrics-form"
import { PublishButton } from "@/components/publications/publish-button"
import Link from "next/link"
import { ArrowLeft, BarChart3, MessageSquare, Calendar } from "lucide-react"

export const metadata: Metadata = { title: "Publicación" }

const statusColor: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-600", scheduled: "bg-blue-50 text-blue-700",
  publishing: "bg-amber-50 text-amber-700", published: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-600", archived: "bg-zinc-50 text-zinc-400",
}
const statusLabel: Record<string, string> = {
  draft: "Borrador", scheduled: "Programada", publishing: "Publicando", published: "Publicada",
  failed: "Error", archived: "Archivada",
}
const objectiveLabel: Record<string, string> = {
  awareness: "Reconocimiento", engagement: "Interacción", leads: "Leads",
  sales: "Ventas", retention: "Retención",
}
const intentLabel: Record<string, string> = {
  purchase_interest: "Interés de compra", price_inquiry: "Consulta precio",
  support_request: "Soporte", complaint: "Queja", general_question: "Consulta",
  spam: "Spam", compliment: "Cumplido", referral: "Referido", unknown: "—",
}

export default async function PublicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const { id } = await params
  const orgId = session?.user.organizationId
  if (!orgId) notFound()

  const org = await getOrg(session!.user.id, orgId)
  if (!org) notFound()

  const pub = await prisma.publication.findFirst({
    where: { id, organizationId: org.id },
    include: {
      campaign:      { select: { id: true, name: true } },
      socialAccount: { select: { platform: true, handle: true } },
    },
  })
  if (!pub) notFound()

  const [metrics, interactions] = await Promise.all([
    prisma.publicationMetric.findMany({
      where:   { publicationId: id },
      orderBy: { metricDate: "desc" },
    }),
    prisma.interaction.findMany({
      where:   { publicationId: id, organizationId: org.id },
      include: { contact: { select: { id: true, name: true } }, analysis: true },
      orderBy: { receivedAt: "desc" },
      take:    20,
    }),
  ])

  const latestMetric = metrics[0]
  const totalLeads   = metrics.reduce((s, m) => s + m.leadsGenerated, 0)
  const totalOpps    = metrics.reduce((s, m) => s + m.opportunitiesGenerated, 0)
  const totalImpr    = metrics.reduce((s, m) => s + m.impressions, 0)

  return (
    <>
      <Header title="Publicación" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6">

        <Link href="/publications" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-indigo-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Volver a publicaciones
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <Badge className={`text-xs ${statusColor[pub.status]}`}>{statusLabel[pub.status]}</Badge>
              <Badge variant="outline" className="text-xs capitalize">{pub.format}</Badge>
              <Badge variant="outline" className="text-xs">{objectiveLabel[pub.objective]}</Badge>
              {pub.socialAccount && (
                <Badge variant="outline" className="text-xs capitalize">{pub.socialAccount.platform} · {pub.socialAccount.handle}</Badge>
              )}
              {pub.campaign && <Badge variant="outline" className="text-xs">{pub.campaign.name}</Badge>}
            </div>
            {pub.title && <h2 className="text-xl font-bold mb-1">{pub.title}</h2>}
            <p className="text-zinc-600 text-sm whitespace-pre-wrap">{pub.body}</p>
            {pub.scheduledAt && (
              <p className="text-xs text-zinc-400 mt-2 flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Programada: {pub.scheduledAt.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "long", year: "numeric" })}
              </p>
            )}
            {pub.lastError && <p role="alert" className="mt-3 text-sm text-red-600">{pub.lastError}</p>}
            {pub.url && (
              <a href={pub.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-indigo-600 hover:underline">
                Ver publicación en la red
              </a>
            )}
          </div>
          <div className="flex flex-col items-start gap-3">
            {!['published', 'publishing', 'archived'].includes(pub.status) && (
              <PublishButton publicationId={pub.id} hasAccount={Boolean(pub.socialAccount)} retry={pub.status === "failed"} />
            )}
            <MetricsForm publicationId={pub.id} publicationTitle={pub.title ?? pub.body.slice(0, 40)} />
          </div>
        </div>

        <Separator />

        {/* ROI metrics */}
        <section>
          <h3 className="text-sm font-semibold text-zinc-700 mb-4 flex items-center gap-1">
            <BarChart3 className="h-4 w-4" /> Métricas acumuladas
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Impresiones",    value: totalImpr.toLocaleString("es-ES") },
              { label: "Leads",          value: totalLeads.toString(),  highlight: totalLeads > 0 },
              { label: "Oportunidades",  value: totalOpps.toString(),   highlight: totalOpps > 0 },
              { label: "Likes",          value: (latestMetric?.likes ?? 0).toLocaleString("es-ES") },
              { label: "Comentarios",    value: (latestMetric?.comments ?? 0).toLocaleString("es-ES") },
              { label: "Compartidos",    value: (latestMetric?.shares ?? 0).toLocaleString("es-ES") },
              { label: "Clics",          value: (latestMetric?.clicks ?? 0).toLocaleString("es-ES") },
              { label: "Mensajes",       value: (latestMetric?.messagesGenerated ?? 0).toLocaleString("es-ES") },
            ].map(({ label, value, highlight }) => (
              <div key={label} className={`rounded-lg border p-3 text-center ${highlight ? "border-indigo-200 bg-indigo-50" : "bg-white"}`}>
                <p className="text-xs text-zinc-500 mb-1">{label}</p>
                <p className={`text-xl font-bold ${highlight ? "text-indigo-600" : "text-zinc-800"}`}>{value}</p>
              </div>
            ))}
          </div>

          {metrics.length > 1 && (
            <p className="text-xs text-zinc-400 mt-2">{metrics.length} snapshots de métricas registrados.</p>
          )}
        </section>

        {/* Interactions from this publication */}
        {interactions.length > 0 && (
          <>
            <Separator />
            <section>
              <h3 className="text-sm font-semibold text-zinc-700 mb-3 flex items-center gap-1">
                <MessageSquare className="h-4 w-4" />
                Interacciones generadas ({interactions.length})
              </h3>
              <ul className="space-y-2">
                {interactions.map((i) => (
                  <li key={i.id} className="rounded-lg border bg-white p-3 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      {i.contact && (
                        <Link href={`/contacts/${i.contact.id}`} className="text-sm font-medium hover:text-indigo-600">
                          {i.contact.name}
                        </Link>
                      )}
                      <p className="text-sm text-zinc-600 mt-0.5">{i.content}</p>
                      {i.analysis && (
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-zinc-400">{intentLabel[i.analysis.intent]}</span>
                          {i.analysis.buyingSignal && (
                            <span className="text-xs rounded-full bg-emerald-50 text-emerald-700 px-1.5 font-medium">Señal de compra</span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="text-xs text-zinc-400 shrink-0">
                      {i.receivedAt.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </>
  )
}

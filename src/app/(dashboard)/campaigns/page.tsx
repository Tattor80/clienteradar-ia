import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { CampaignSheet } from "@/components/campaigns/campaign-sheet"
import { ContentGenerator } from "@/components/campaigns/content-generator"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = { title: "Campañas" }

const statusStyle: Record<string, string> = {
  draft:     "bg-zinc-100 text-zinc-600",
  active:    "bg-emerald-50 text-emerald-700",
  paused:    "bg-amber-50 text-amber-700",
  completed: "bg-blue-50 text-blue-700",
}
const statusLabel: Record<string, string> = {
  draft: "Borrador", active: "Activa", paused: "Pausada", completed: "Completada",
}

export default async function CampaignsPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const campaigns = org
    ? await prisma.campaign.findMany({
        where: { organizationId: org.id },
        include: { _count: { select: { publications: true } } },
        orderBy: { createdAt: "desc" },
      })
    : []

  return (
    <>
      <Header title="Campañas" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-zinc-500">{campaigns.length} campañas</p>
          <div className="flex gap-2">
            <ContentGenerator />
            <CampaignSheet />
          </div>
        </div>

        {campaigns.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            Crea tu primera campaña para agrupar publicaciones y medir resultados.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {campaigns.map((c) => (
              <div key={c.id} className="rounded-lg border bg-white p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-sm">{c.name}</h3>
                  <Badge className={`text-xs shrink-0 ${statusStyle[c.status]}`}>
                    {statusLabel[c.status]}
                  </Badge>
                </div>
                {c.objective && (
                  <p className="text-xs text-zinc-500 line-clamp-2 mb-3">{c.objective}</p>
                )}
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>{c._count.publications} publicaciones</span>
                  {c.startDate && (
                    <span>{c.startDate.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                      {c.endDate ? ` → ${c.endDate.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}` : ""}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  )
}

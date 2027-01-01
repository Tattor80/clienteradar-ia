import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { PublicationSheet } from "@/components/publications/publication-sheet"
import { MetricsForm } from "@/components/publications/metrics-form"
import Link from "next/link"

export const metadata: Metadata = { title: "Publicaciones" }

const PAGE_SIZE = 50

const statusColor: Record<string, string> = {
  draft:     "text-zinc-500 bg-zinc-100",
  scheduled: "text-blue-600 bg-blue-50",
  publishing: "text-amber-600 bg-amber-50",
  published: "text-emerald-600 bg-emerald-50",
  failed:    "text-red-600 bg-red-50",
  archived:  "text-zinc-400 bg-zinc-50",
}

const statusLabel: Record<string, string> = {
  draft: "Borrador", scheduled: "Programada", published: "Publicada",
  failed: "Error", archived: "Archivada",
}

export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number(pageParam ?? 1))

  const [publications, total, campaigns, socialAccounts] = org
    ? await Promise.all([
        prisma.publication.findMany({
          where: { organizationId: org.id },
          include: { metrics: { orderBy: { metricDate: "desc" }, take: 1 }, socialAccount: true },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
        }),
        prisma.publication.count({ where: { organizationId: org.id } }),
        prisma.campaign.findMany({
          where: { organizationId: org.id, status: { in: ["draft","active"] } },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.socialAccount.findMany({
          where: { organizationId: org.id, platform: { in: ["facebook", "instagram"] }, status: "active" },
          select: { id: true, handle: true, displayName: true, platform: true },
          orderBy: { createdAt: "asc" },
        }),
      ])
    : [[], 0, [], []]

  const totalPages = Math.ceil(total / PAGE_SIZE)

  return (
    <>
      <Header title="Publicaciones" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-zinc-500">{total} publicaciones</p>
          <PublicationSheet campaigns={campaigns} socialAccounts={socialAccounts} />
        </div>

        {publications.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            Crea tu primera publicación para comenzar a rastrear leads.
          </div>
        ) : (
          <div className="rounded-lg border bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b bg-zinc-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Publicación</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Red</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Estado</th>
                  <th className="px-4 py-3 text-right font-medium text-zinc-500">Leads</th>
                  <th className="px-4 py-3 text-right font-medium text-zinc-500">Oportunidades</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {publications.map((p) => {
                  const metric = p.metrics[0]
                  return (
                    <tr key={p.id} className="hover:bg-zinc-50">
                      <td className="px-4 py-3 font-medium max-w-xs truncate">
                        <Link href={`/publications/${p.id}`} className="hover:text-indigo-600">
                          {p.title ?? p.body.slice(0, 60)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-zinc-500 capitalize">{p.socialAccount?.platform ?? "manual"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[p.status]}`}>
                          {statusLabel[p.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-600">
                        {metric?.leadsGenerated ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600">
                        {metric?.opportunitiesGenerated ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MetricsForm
                          publicationId={p.id}
                          publicationTitle={p.title ?? p.body.slice(0, 40)}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-zinc-500">
              Página {page} de {totalPages} · {total} publicaciones
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/publications?page=${page - 1}`}
                  className="rounded-md border px-3 py-1.5 hover:bg-zinc-50 transition-colors"
                >
                  ← Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/publications?page=${page + 1}`}
                  className="rounded-md border px-3 py-1.5 hover:bg-zinc-50 transition-colors"
                >
                  Siguiente →
                </Link>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  )
}

import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { PublicationSheet } from "@/components/publications/publication-sheet"
import { Badge } from "@/components/ui/badge"
import { CalendarDays } from "lucide-react"

export const metadata: Metadata = { title: "Calendario" }

const statusColor: Record<string, string> = {
  draft:     "bg-zinc-100 text-zinc-600",
  scheduled: "bg-blue-50 text-blue-700",
  published: "bg-emerald-50 text-emerald-700",
  failed:    "bg-red-50 text-red-600",
  archived:  "bg-zinc-50 text-zinc-400",
}
const statusLabel: Record<string, string> = {
  draft: "Borrador", scheduled: "Programada", published: "Publicada",
  failed: "Error", archived: "Archivada",
}

function groupByWeek(pubs: { id: string; scheduledAt: Date | null; publishedAt: Date | null; title: string | null; body: string; status: string; format: string; objective: string }[]) {
  const map = new Map<string, typeof pubs>()

  for (const p of pubs) {
    const date = p.scheduledAt ?? p.publishedAt
    if (!date) {
      const key = "Sin fecha"
      map.set(key, [...(map.get(key) ?? []), p])
      continue
    }
    const d = new Date(date)
    // Week start (Monday)
    const day = d.getDay()
    const diff = (day === 0 ? -6 : 1) - day
    const monday = new Date(d)
    monday.setDate(d.getDate() + diff)
    monday.setHours(0, 0, 0, 0)
    const key = monday.toISOString()
    map.set(key, [...(map.get(key) ?? []), p])
  }

  return [...map.entries()].sort(([a], [b]) => {
    if (a === "Sin fecha") return 1
    if (b === "Sin fecha") return -1
    return a.localeCompare(b)
  })
}

function weekLabel(key: string) {
  if (key === "Sin fecha") return "Sin fecha programada"
  const monday = new Date(key)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  const fmt = (d: Date) => d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })
  return `${fmt(monday)} — ${fmt(sunday)}`
}

export default async function CalendarPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const publications = org
    ? await prisma.publication.findMany({
        where: {
          organizationId: org.id,
          status: { in: ["draft", "scheduled", "published"] },
        },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
        take: 200,
      })
    : []

  const weeks = groupByWeek(publications)

  return (
    <>
      <Header title="Calendario editorial" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <p className="text-sm text-zinc-500">{publications.length} publicaciones</p>
          <PublicationSheet />
        </div>

        {publications.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            No hay publicaciones programadas. Crea la primera.
          </div>
        ) : (
          <div className="space-y-8">
            {weeks.map(([weekKey, pubs]) => (
              <div key={weekKey}>
                <div className="flex items-center gap-2 mb-3">
                  <CalendarDays className="h-4 w-4 text-zinc-400" />
                  <h3 className="text-sm font-semibold text-zinc-600">{weekLabel(weekKey)}</h3>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500">{pubs.length}</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {pubs.map((p) => {
                    const date = p.scheduledAt ?? p.publishedAt
                    return (
                      <div key={p.id} className="rounded-lg border bg-white p-3 hover:shadow-sm transition-shadow">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <Badge className={`text-xs shrink-0 ${statusColor[p.status]}`}>
                            {statusLabel[p.status]}
                          </Badge>
                          <span className="text-xs text-zinc-400 capitalize shrink-0">{p.format}</span>
                        </div>
                        <p className="text-sm font-medium line-clamp-2 mb-1">
                          {p.title ?? p.body.slice(0, 60)}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-zinc-400 capitalize">{p.objective}</span>
                          {date && (
                            <span className="text-xs text-zinc-500 font-medium">
                              {date.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" })}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  )
}

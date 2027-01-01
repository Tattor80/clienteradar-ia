import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import Link from "next/link"
import { InteractionSheet } from "@/components/interactions/interaction-sheet"
import { InteractionCsvImport } from "@/components/interactions/interaction-csv-import"

export const metadata: Metadata = { title: "Interacciones" }

const PAGE_SIZE = 50

export default async function InteractionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number(pageParam ?? 1))

  const [interactions, total, contacts] = org
    ? await Promise.all([
        prisma.interaction.findMany({
          where: { organizationId: org.id },
          include: { contact: true, analysis: true },
          orderBy: { receivedAt: "desc" },
          skip: (page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
        }),
        prisma.interaction.count({ where: { organizationId: org.id } }),
        prisma.contact.findMany({
          where: { organizationId: org.id },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
      ])
    : [[], 0, []]

  const totalPages = Math.ceil(total / PAGE_SIZE)

  return (
    <>
      <Header title="Interacciones" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-zinc-500">{total} interacciones</p>
          <div className="flex gap-2">
            <InteractionCsvImport />
            <InteractionSheet contacts={contacts} />
          </div>
        </div>

        {interactions.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            Registra tu primera interacción para empezar a clasificar leads.
          </div>
        ) : (
          <div className="rounded-lg border bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b bg-zinc-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Contacto</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Canal</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Contenido</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Intención IA</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {interactions.map((i) => (
                  <tr key={i.id} className="hover:bg-zinc-50 cursor-pointer">
                    <td className="px-4 py-3 font-medium">{i.contact?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-zinc-500 capitalize">{i.channel.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-zinc-600 max-w-xs truncate">{i.content}</td>
                    <td className="px-4 py-3">
                      {i.analysis ? (
                        <span className={`text-xs ${i.analysis.buyingSignal ? "text-emerald-600 font-medium" : "text-zinc-400"}`}>
                          {i.analysis.intent.replace("_", " ")}
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-300">Sin análisis</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-400 text-xs">
                      {i.receivedAt.toLocaleDateString("es-ES")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-zinc-500">
              Página {page} de {totalPages} · {total} interacciones
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/interactions?page=${page - 1}`}
                  className="rounded-md border px-3 py-1.5 hover:bg-zinc-50 transition-colors"
                >
                  ← Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/interactions?page=${page + 1}`}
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

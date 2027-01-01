import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { ContactSheet } from "@/components/contacts/contact-sheet"
import { CSVImport } from "@/components/contacts/csv-import"
import { ContactSearch } from "@/components/contacts/contact-search"
import Link from "next/link"

export const metadata: Metadata = { title: "Contactos" }

const PAGE_SIZE = 50

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number(pageParam ?? 1))

  const [contacts, total] = org
    ? await Promise.all([
        prisma.contact.findMany({
          where:   { organizationId: org.id },
          orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
          skip:    (page - 1) * PAGE_SIZE,
          take:    PAGE_SIZE,
        }),
        prisma.contact.count({ where: { organizationId: org.id } }),
      ])
    : [[], 0]

  const totalPages = Math.ceil(total / PAGE_SIZE)

  const temperatureLabel = { cold: "Frío", warm: "Tibio", hot: "Caliente" } as const
  const temperatureColor = {
    cold: "text-blue-600 bg-blue-50",
    warm: "text-amber-600 bg-amber-50",
    hot: "text-red-600 bg-red-50",
  } as const

  return (
    <>
      <Header title="Contactos" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <ContactSearch />
          <div className="flex gap-2 shrink-0">
            <CSVImport />
            <ContactSheet />
          </div>
        </div>

        {contacts.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            Aún no hay contactos. Importa o crea el primero.
          </div>
        ) : (
          <div className="rounded-lg border bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b bg-zinc-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Nombre</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Empresa</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Plataforma</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">Temperatura</th>
                  <th className="px-4 py-3 text-right font-medium text-zinc-500">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50 cursor-pointer">
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/contacts/${c.id}`} className="hover:text-indigo-600 transition-colors">{c.name}</Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-500">{c.company ?? "—"}</td>
                    <td className="px-4 py-3 text-zinc-500 capitalize">{c.sourcePlatform ?? "manual"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${temperatureColor[c.leadTemperature]}`}>
                        {temperatureLabel[c.leadTemperature]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{c.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-zinc-500">
              Página {page} de {totalPages} · {total} contactos
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/contacts?page=${page - 1}`}
                  className="rounded-md border px-3 py-1.5 hover:bg-zinc-50 transition-colors"
                >
                  ← Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/contacts?page=${page + 1}`}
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

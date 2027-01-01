import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { TaskSheet } from "@/components/tasks/task-sheet"
import { TaskList } from "@/components/tasks/task-list"

export const metadata: Metadata = { title: "Tareas" }

export default async function TasksPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const [tasks, contacts, opportunities] = org
    ? await Promise.all([
        prisma.task.findMany({
          where: { organizationId: org.id },
          include: {
            contact:     { select: { id: true, name: true } },
            opportunity: { select: { id: true, title: true } },
          },
          orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
        }),
        prisma.contact.findMany({
          where: { organizationId: org.id },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.opportunity.findMany({
          where: { organizationId: org.id, stage: { notIn: ["won", "lost"] } },
          select: { id: true, title: true },
          orderBy: { updatedAt: "desc" },
        }),
      ])
    : [[], [], []]

  const pending   = tasks.filter((t) => t.status === "pending" || t.status === "in_progress")
  const completed = tasks.filter((t) => t.status === "completed" || t.status === "cancelled")

  return (
    <>
      <Header title="Tareas" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-zinc-500">
            {pending.length} pendientes · {completed.length} completadas
          </p>
          <TaskSheet contacts={contacts} opportunities={opportunities} />
        </div>

        {tasks.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-zinc-400">
            Sin tareas. Crea la primera para hacer seguimiento.
          </div>
        ) : (
          <div className="space-y-6">
            {pending.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-2">Pendientes</h3>
                <TaskList tasks={pending} />
              </div>
            )}
            {completed.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400 mb-2">Completadas</h3>
                <TaskList tasks={completed} />
              </div>
            )}
          </div>
        )}
      </main>
    </>
  )
}

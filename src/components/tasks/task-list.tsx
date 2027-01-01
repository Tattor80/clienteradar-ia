"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CheckCircle2, Circle, Clock, XCircle, Calendar, Link2, Loader2, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface Task {
  id:          string
  title:       string
  description?: string | null
  dueAt?:      Date | null
  status:      string
  contact?:    { id: string; name: string } | null
  opportunity?: { id: string; title: string } | null
}

const STATUS_CONFIG = {
  pending:     { label: "Pendiente",   icon: Circle,        color: "text-zinc-400" },
  in_progress: { label: "En progreso", icon: Clock,         color: "text-blue-500" },
  completed:   { label: "Completada",  icon: CheckCircle2,  color: "text-emerald-500" },
  cancelled:   { label: "Cancelada",   icon: XCircle,       color: "text-zinc-300" },
} as const

type StatusKey = keyof typeof STATUS_CONFIG

export function TaskList({ tasks }: { tasks: Task[] }) {
  const router = useRouter()
  const [updating, setUpdating] = useState<string | null>(null)

  async function changeStatus(taskId: string, newStatus: StatusKey) {
    setUpdating(taskId)
    await fetch(`/api/tasks/${taskId}`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ status: newStatus }),
    })
    setUpdating(null)
    router.refresh()
  }

  return (
    <ul className="space-y-2">
      {tasks.map((task) => {
        const cfg    = STATUS_CONFIG[task.status as StatusKey] ?? STATUS_CONFIG.pending
        const done   = task.status === "completed" || task.status === "cancelled"
        const active = task.status === "in_progress"
        const overdue = task.dueAt && !done && new Date(task.dueAt) < new Date()
        const Icon   = cfg.icon

        return (
          <li key={task.id} className={cn(
            "flex items-start gap-3 rounded-lg border bg-white p-3 hover:shadow-sm",
            active && "border-blue-100 bg-blue-50/30"
          )}>

            {/* Status toggle */}
            <DropdownMenu>
              <DropdownMenuTrigger
                className="mt-0.5 shrink-0 flex items-center gap-0.5 group"
                disabled={updating === task.id}
              >
                  {updating === task.id
                    ? <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                    : <Icon className={cn("h-4 w-4", cfg.color)} />
                  }
                  <ChevronDown className="h-2.5 w-2.5 text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="text-sm w-40">
                {(Object.keys(STATUS_CONFIG) as StatusKey[]).map((s) => {
                  const c = STATUS_CONFIG[s]
                  const SI = c.icon
                  return (
                    <DropdownMenuItem
                      key={s}
                      onClick={() => changeStatus(task.id, s)}
                      className={cn("gap-2", task.status === s && "bg-zinc-50 font-medium")}
                    >
                      <SI className={cn("h-3.5 w-3.5", c.color)} />
                      {c.label}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="flex-1 min-w-0">
              <p className={cn(
                "text-sm font-medium",
                done   && "line-through text-zinc-400",
                active && "text-blue-800",
              )}>
                {task.title}
              </p>
              {task.description && (
                <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{task.description}</p>
              )}
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {task.dueAt && (
                  <span className={cn(
                    "text-xs flex items-center gap-1",
                    overdue ? "text-red-500 font-medium" : "text-zinc-400"
                  )}>
                    <Calendar className="h-3 w-3" />
                    {new Date(task.dueAt).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                    {overdue && " (vencida)"}
                  </span>
                )}
                {task.contact && (
                  <span className="text-xs text-zinc-400 flex items-center gap-1">
                    <Link2 className="h-3 w-3" />{task.contact.name}
                  </span>
                )}
                {task.opportunity && (
                  <span className="text-xs text-zinc-400 flex items-center gap-1">
                    <Link2 className="h-3 w-3" />{task.opportunity.title}
                  </span>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

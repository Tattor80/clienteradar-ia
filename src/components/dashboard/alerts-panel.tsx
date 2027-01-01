import Link from "next/link"
import { AlertTriangle, Inbox, Flame, Clock } from "lucide-react"

interface Props {
  urgentInbox:    number
  hotLeads:       number
  overdueTasksCount: number
}

export function AlertsPanel({ urgentInbox, hotLeads, overdueTasksCount }: Props) {
  const alerts = [
    urgentInbox > 0 && {
      icon: Inbox,
      color: "text-red-600 bg-red-50 border-red-100",
      label: `${urgentInbox} mensaje${urgentInbox > 1 ? "s" : ""} urgente${urgentInbox > 1 ? "s" : ""} sin gestionar`,
      href:  "/inbox",
    },
    hotLeads > 0 && {
      icon: Flame,
      color: "text-amber-600 bg-amber-50 border-amber-100",
      label: `${hotLeads} lead${hotLeads > 1 ? "s" : ""} caliente${hotLeads > 1 ? "s" : ""} esperando respuesta`,
      href:  "/contacts",
    },
    overdueTasksCount > 0 && {
      icon: Clock,
      color: "text-zinc-600 bg-zinc-50 border-zinc-200",
      label: `${overdueTasksCount} tarea${overdueTasksCount > 1 ? "s" : ""} vencida${overdueTasksCount > 1 ? "s" : ""}`,
      href:  "/tasks",
    },
  ].filter(Boolean) as { icon: React.ElementType; color: string; label: string; href: string }[]

  if (alerts.length === 0) return null

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 uppercase tracking-wide">
        <AlertTriangle className="h-3.5 w-3.5" />
        Alertas
      </div>
      {alerts.map((alert) => (
        <Link
          key={alert.href}
          href={alert.href}
          className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-80 ${alert.color}`}
        >
          <alert.icon className="h-4 w-4 shrink-0" />
          {alert.label}
        </Link>
      ))}
    </div>
  )
}

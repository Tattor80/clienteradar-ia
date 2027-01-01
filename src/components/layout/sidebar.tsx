"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard, Users, Rss, MessageSquare, TrendingUp,
  Inbox, BarChart3, Settings, Radar, CheckSquare, Megaphone, CalendarDays,
} from "lucide-react"
import { cn } from "@/lib/utils"

const nav = [
  { href: "/dashboard",     label: "Dashboard",           icon: LayoutDashboard },
  { href: "/inbox",         label: "Bandeja Inteligente", icon: Inbox },
  { href: "/contacts",      label: "Contactos",           icon: Users },
  { href: "/interactions",  label: "Interacciones",       icon: MessageSquare },
  { href: "/publications",  label: "Publicaciones",       icon: Rss },
  { href: "/calendar",      label: "Calendario",          icon: CalendarDays },
  { href: "/campaigns",     label: "Campañas",            icon: Megaphone },
  { href: "/opportunities", label: "Oportunidades",       icon: TrendingUp },
  { href: "/tasks",         label: "Tareas",              icon: CheckSquare },
  { href: "/reports",       label: "Informes",            icon: BarChart3 },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-full w-60 flex-col border-r bg-white dark:bg-zinc-900 dark:border-zinc-800">
      <div className="flex h-14 items-center gap-2 border-b dark:border-zinc-800 px-4">
        <Radar className="h-5 w-5 text-indigo-600" />
        <span className="font-semibold text-sm dark:text-zinc-100">ClienteRadar IA</span>
      </div>

      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              pathname === href || pathname.startsWith(href + "/")
                ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400"
                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="border-t dark:border-zinc-800 p-2">
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          <Settings className="h-4 w-4" />
          Configuración
        </Link>
      </div>
    </aside>
  )
}

"use client"

import Link from "next/link"
import { signOut } from "next-auth/react"
import { Bell, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OrgSwitcher } from "./org-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { useUrgentCount } from "@/lib/hooks/use-urgent-count"

interface HeaderProps {
  title: string
  userName?: string
}

export function Header({ title, userName }: HeaderProps) {
  const urgentCount = useUrgentCount()

  return (
    <header className="flex h-14 items-center justify-between border-b bg-white dark:bg-zinc-900 dark:border-zinc-800 px-4 gap-4">
      <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">{title}</h1>

      <div className="flex items-center gap-1 ml-auto">
        <OrgSwitcher />

        <Link
          href="/inbox"
          className="relative rounded-md p-1.5 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          title="Bandeja inteligente"
        >
          <Bell className="h-4 w-4" />
          {urgentCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white leading-none">
              {urgentCount > 9 ? "9+" : urgentCount}
            </span>
          )}
        </Link>

        <ThemeToggle />

        {userName && (
          <span className="text-sm text-zinc-500 dark:text-zinc-400 hidden sm:block px-1">
            {userName}
          </span>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="gap-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Salir</span>
        </Button>
      </div>
    </header>
  )
}

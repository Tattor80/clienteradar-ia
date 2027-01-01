"use client"
import { Sun, Moon, Monitor } from "lucide-react"
import { useTheme } from "./theme-provider"

const CYCLE: Record<string, "dark" | "system" | "light"> = {
  light: "dark",
  dark: "system",
  system: "light",
}
const LABEL = { light: "Claro", dark: "Oscuro", system: "Sistema" }
const ICON = { light: Sun, dark: Moon, system: Monitor }

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const Icon = ICON[theme]

  return (
    <button
      onClick={() => setTheme(CYCLE[theme])}
      title={`Tema: ${LABEL[theme]}`}
      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}

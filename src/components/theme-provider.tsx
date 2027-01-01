"use client"
import { createContext, useContext, useEffect, useSyncExternalStore } from "react"

type Theme = "light" | "dark" | "system"

const THEME_KEY = "cr-theme"
const THEME_EVENT = "cr-theme-change"

function getThemeSnapshot(): Theme {
  const stored = localStorage.getItem(THEME_KEY)
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system"
}

function getServerThemeSnapshot(): Theme {
  return "system"
}

function subscribeToTheme(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(THEME_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(THEME_EVENT, onChange)
  }
}

const ThemeCtx = createContext<{ theme: Theme; setTheme: (t: Theme) => void }>({
  theme: "system",
  setTheme: () => {},
})

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot)

  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () =>
      root.classList.toggle("dark", theme === "dark" || (theme === "system" && mq.matches))
    apply()
    if (theme === "system") mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [theme])

  function setTheme(t: Theme) {
    localStorage.setItem(THEME_KEY, t)
    window.dispatchEvent(new Event(THEME_EVENT))
  }

  return <ThemeCtx.Provider value={{ theme, setTheme }}>{children}</ThemeCtx.Provider>
}

export const useTheme = () => useContext(ThemeCtx)

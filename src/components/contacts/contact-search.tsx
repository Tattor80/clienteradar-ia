"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Search, Flame, X, Loader2 } from "lucide-react"
import { useDebounce } from "@/lib/hooks/use-debounce"

interface Result {
  id:              string
  name:            string
  company:         string | null
  email:           string | null
  sourcePlatform:  string | null
  score:           number
  leadTemperature: string
}

export function ContactSearch() {
  const router = useRouter()
  const ref    = useRef<HTMLDivElement>(null)

  const [query, setQuery]     = useState("")
  const [fetched, setFetched] = useState<Result[]>([])
  const [open, setOpen]       = useState(false)
  const debouncedQuery        = useDebounce(query, 300)

  // Derived states — no explicit loading/results state needed
  const isSearching = query.length >= 2 && query !== debouncedQuery
  const results     = debouncedQuery.length >= 2 ? fetched : []

  useEffect(() => {
    if (debouncedQuery.length < 2) return
    let cancelled = false
    fetch(`/api/contacts/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then((r) => r.json())
      .then(({ data }) => { if (!cancelled) setFetched(data ?? []) })
      .catch(() => null)
    return () => { cancelled = true }
  }, [debouncedQuery])

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  function clear() {
    setQuery("")
    setFetched([])
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative w-full max-w-xs">
      <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
        <Search className="h-4 w-4 text-zinc-400 shrink-0" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar contacto..."
          className="flex-1 text-sm outline-none bg-transparent"
        />
        {isSearching && <Loader2 className="h-3.5 w-3.5 text-zinc-400 animate-spin shrink-0" />}
        {query && !isSearching && (
          <button onClick={clear}>
            <X className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-600" />
          </button>
        )}
      </div>

      {open && query.length >= 2 && !isSearching && (
        <div className="absolute top-full mt-1 w-full z-50 rounded-lg border bg-white shadow-lg overflow-hidden">
          {results.length === 0 && (
            <p className="px-3 py-2 text-xs text-zinc-400">Sin resultados para &ldquo;{query}&rdquo;</p>
          )}
          {results.map((c) => (
            <button
              key={c.id}
              className="flex items-center gap-3 w-full px-3 py-2.5 hover:bg-zinc-50 text-left"
              onClick={() => { router.push(`/contacts/${c.id}`); clear() }}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium truncate">{c.name}</p>
                  {c.leadTemperature === "hot" && <Flame className="h-3 w-3 text-red-500 shrink-0" />}
                </div>
                {(c.company || c.email) && (
                  <p className="text-xs text-zinc-400 truncate">{c.company ?? c.email}</p>
                )}
              </div>
              <span className="text-xs font-semibold text-indigo-600 shrink-0">{c.score}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

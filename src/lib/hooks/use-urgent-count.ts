"use client"
import { useEffect, useState } from "react"

export function useUrgentCount() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const es = new EventSource("/api/notifications/stream")

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as { urgentCount: number }
        setCount(data.urgentCount ?? 0)
      } catch {
        // ignore malformed events
      }
    }

    es.onerror = () => es.close()

    return () => es.close()
  }, [])

  return count
}

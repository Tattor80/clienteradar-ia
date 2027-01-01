"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

export function RegisterForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        email: fd.get("email"),
        password: fd.get("password"),
        organizationName: fd.get("organizationName"),
      }),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? "Error al crear la cuenta.")
      setLoading(false)
      return
    }

    router.push("/login?registered=1")
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">Nombre completo</label>
        <input name="name" type="text" required className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
      </div>
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">Nombre de la organización</label>
        <input name="organizationName" type="text" required className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
      </div>
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
        <input name="email" type="email" required autoComplete="email" className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
      </div>
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">Contraseña</label>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
        <p className="text-xs text-zinc-400 mt-1">Mínimo 8 caracteres</p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Creando cuenta..." : "Crear cuenta"}
      </Button>

      <p className="text-center text-sm text-zinc-500">
        ¿Ya tienes cuenta?{" "}
        <a href="/login" className="text-indigo-600 font-medium hover:underline">
          Inicia sesión
        </a>
      </p>
    </form>
  )
}

"use client"

import { Suspense, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { signIn } from "next-auth/react"

export const dynamic = "force-dynamic"

function SsoInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const attempted = useRef(false)

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true

    const email = searchParams.get("email")
    const ts    = searchParams.get("ts")
    const token = searchParams.get("token")

    if (!email || !ts || !token) {
      router.replace("/login?error=invalid_sso")
      return
    }

    signIn("sso", { email, ts, token, redirect: false }).then((result) => {
      if (result?.ok) {
        router.replace("/dashboard")
      } else {
        router.replace("/login?error=sso_failed")
      }
    })
  }, [searchParams, router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50">
      <p className="text-sm text-zinc-500">Iniciando sesión…</p>
    </div>
  )
}

export default function SsoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-zinc-50">
          <p className="text-sm text-zinc-500">Cargando…</p>
        </div>
      }
    >
      <SsoInner />
    </Suspense>
  )
}

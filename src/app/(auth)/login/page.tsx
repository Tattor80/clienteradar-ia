import type { Metadata } from "next"
import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = { title: "Iniciar sesión" }

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">ClienteRadar IA</h1>
          <p className="mt-1 text-sm text-zinc-500">Inicia sesión en tu cuenta</p>
        </div>
        <LoginForm />
      </div>
    </div>
  )
}

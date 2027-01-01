import type { Metadata } from "next"
import { RegisterForm } from "@/components/auth/register-form"

export const metadata: Metadata = { title: "Crear cuenta" }

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">ClienteRadar IA</h1>
          <p className="mt-1 text-sm text-zinc-500">Crea tu organización</p>
        </div>
        <RegisterForm />
      </div>
    </div>
  )
}

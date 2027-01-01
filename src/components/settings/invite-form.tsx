"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { UserPlus, Copy, CheckCheck } from "lucide-react"
import { useRouter } from "next/navigation"

const ROLES = [
  { value: "admin",    label: "Admin" },
  { value: "manager",  label: "Manager" },
  { value: "marketer", label: "Marketing" },
  { value: "sales",    label: "Ventas" },
  { value: "viewer",   label: "Visualizador" },
] as const

interface Props { orgId: string }

export function InviteForm({ orgId }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState("sales")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ email: string; tempPassword?: string } | null>(null)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const res = await fetch(`/api/organizations/${orgId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: fd.get("email"), name: fd.get("name"), role }),
    })

    const data = await res.json()
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : "Error al invitar al usuario.")
      setLoading(false)
      return
    }

    setResult(data.data)
    setLoading(false)
    router.refresh()
  }

  async function copyCredentials() {
    if (!result) return
    const text = result.tempPassword
      ? `Email: ${result.email}\nContraseña temporal: ${result.tempPassword}\n\nInicia sesión en la app y cambia tu contraseña.`
      : `Email: ${result.email}\nEsta persona ya tenía cuenta. Ha sido añadida a la organización.`
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleClose() {
    setOpen(false)
    setResult(null)
    setError(null)
  }

  return (
    <>
      <Button size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" />
        Invitar usuario
      </Button>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invitar usuario a la organización</DialogTitle>
          </DialogHeader>

          {result ? (
            <div className="space-y-4 mt-2">
              <div className="rounded-md bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 space-y-2">
                <p className="font-semibold">Usuario añadido correctamente.</p>
                <p>Email: <span className="font-mono">{result.email}</span></p>
                {result.tempPassword && (
                  <p>Contraseña temporal: <span className="font-mono font-bold">{result.tempPassword}</span></p>
                )}
                {!result.tempPassword && (
                  <p className="text-xs text-emerald-600">Este usuario ya tenía cuenta — ha sido añadido sin contraseña nueva.</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button onClick={copyCredentials} variant="outline" className="gap-2 flex-1">
                  {copied ? <CheckCheck className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado" : "Copiar credenciales"}
                </Button>
                <Button onClick={handleClose}>Cerrar</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 mt-2">
              <div>
                <Label htmlFor="inv-name">Nombre completo</Label>
                <Input id="inv-name" name="name" required className="mt-1" />
              </div>
              <div>
                <Label htmlFor="inv-email">Email</Label>
                <Input id="inv-email" name="email" type="email" required className="mt-1" />
              </div>
              <div>
                <Label>Rol</Label>
                <Select value={role} onValueChange={(v) => setRole(v ?? "sales")}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div className="flex gap-2">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? "Invitando..." : "Invitar"}
                </Button>
                <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

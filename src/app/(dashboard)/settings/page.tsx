import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { OrgSettingsForm } from "@/components/settings/org-settings-form"
import { InviteForm } from "@/components/settings/invite-form"
import { WebhookSection } from "@/components/settings/webhook-section"
import { TemplateSelector } from "@/components/settings/template-selector"
import { ChangePasswordForm } from "@/components/settings/change-password-form"
import { SocialAccountsSection } from "@/components/settings/social-accounts-section"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = { title: "Configuración" }

const roleLabel: Record<string, string> = {
  owner: "Propietario", admin: "Admin", manager: "Manager",
  marketer: "Marketing", sales: "Ventas", viewer: "Visualizador",
}

export default async function SettingsPage() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null

  const [members, templates, socialAccounts] = org
    ? await Promise.all([
        prisma.membership.findMany({
          where: { organizationId: org.id },
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        }),
        prisma.sectorTemplate.findMany({ orderBy: { sector: "asc" } }),
        prisma.socialAccount.findMany({
          where: { organizationId: org.id },
          select: { id: true, platform: true, handle: true, displayName: true, status: true },
          orderBy: { createdAt: "asc" },
        }),
      ])
    : [[], [], []]

  const metaConfigured = !!(process.env.META_APP_ID && process.env.META_APP_SECRET)
  const linkedinConfigured = !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET)

  const myRole = members.find((m) => m.userId === session?.user.id)?.role ?? "viewer"
  const canEdit = ["owner", "admin"].includes(myRole)

  return (
    <>
      <Header title="Configuración" userName={session?.user?.name ?? undefined} />
      <main className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full space-y-8">

        {/* Organización */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">Organización</h2>
          {org ? (
            <OrgSettingsForm
              orgId={org.id}
              name={org.name}
              sector={org.sector ?? ""}
              canEdit={canEdit}
            />
          ) : (
            <p className="text-sm text-zinc-400">No perteneces a ninguna organización.</p>
          )}
        </section>

        {/* Plantillas sectoriales */}
        {org && canEdit && templates.length > 0 && (
          <>
            <Separator />
            <section>
              <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">
                Plantilla sectorial
              </h2>
              <TemplateSelector
                orgId={org.id}
                templates={templates}
                currentSector={org.sector ?? null}
              />
            </section>
          </>
        )}

        <Separator />

        {/* Miembros + Invitación */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">
              Miembros ({members.length})
            </h2>
            {canEdit && org && <InviteForm orgId={org.id} />}
          </div>
          <div className="rounded-lg border bg-white overflow-hidden">
            <ul className="divide-y">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{m.user.name}</p>
                    <p className="text-xs text-zinc-500">{m.user.email}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">{roleLabel[m.role]}</Badge>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-zinc-400 mt-2">
            La contraseña temporal se muestra una sola vez al invitar.
          </p>
        </section>

        <Separator />

        {/* Cuentas sociales */}
        {org && (
          <>
            <Separator />
            <section>
              <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-1">
                Cuentas sociales
              </h2>
              <p className="text-xs text-zinc-500 mb-3">
                Conecta tus cuentas de redes sociales para recibir mensajes y comentarios automáticamente.
              </p>
              <SocialAccountsSection
                accounts={socialAccounts}
                canEdit={canEdit}
                metaConfigured={metaConfigured}
                linkedinConfigured={linkedinConfigured}
              />
            </section>
          </>
        )}

        {/* Webhooks */}
        {org && (
          <section>
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">
              Webhook inbound
            </h2>
            <p className="text-xs text-zinc-500 mb-3">
              Conecta n8n, Zapier o cualquier herramienta para enviar interacciones directamente a ClienteRadar IA.
            </p>
            <WebhookSection
              orgId={org.id}
              orgSlug={org.slug}
              webhookSecret={org.webhookSecret ?? null}
            />
          </section>
        )}

        <Separator />

        {/* Cuenta */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">Cuenta</h2>
          <div className="rounded-lg border bg-white p-4 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-zinc-500">Nombre</span>
              <span className="font-medium">{session?.user.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Email</span>
              <span className="font-medium">{session?.user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Rol</span>
              <span className="font-medium">{roleLabel[myRole]}</span>
            </div>
          </div>
        </section>

        <Separator />

        {/* Cambiar contraseña */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">
            Cambiar contraseña
          </h2>
          <ChangePasswordForm />
        </section>
      </main>
    </>
  )
}

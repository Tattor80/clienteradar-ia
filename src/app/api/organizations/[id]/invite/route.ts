import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import bcrypt from "bcryptjs"
import { z } from "zod"

const ROLES = ["admin","manager","marketer","sales","viewer"] as const

const schema = z.object({
  email: z.email(),
  name:  z.string().min(2).max(100),
  role:  z.enum(ROLES).default("sales"),
})

function randomPassword(len = 12) {
  const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$"
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
}

async function sendInviteEmail(opts: {
  to:          string
  name:        string
  orgName:     string
  tempPassword: string
  inviterName: string
  appUrl:      string
}) {
  if (!process.env.RESEND_API_KEY) return false

  const { Resend } = await import("resend")
  const resend = new Resend(process.env.RESEND_API_KEY)

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><style>
  body { font-family: -apple-system, sans-serif; background: #f4f4f5; margin: 0; padding: 24px; }
  .card { background: white; border-radius: 12px; padding: 32px; max-width: 480px; margin: 0 auto; }
  h1 { color: #4f46e5; font-size: 22px; margin: 0 0 8px; }
  p { color: #52525b; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
  .creds { background: #f4f4f5; border-radius: 8px; padding: 16px; margin: 20px 0; }
  .creds p { margin: 4px 0; font-size: 14px; }
  .creds strong { color: #18181b; }
  .btn { display: inline-block; background: #4f46e5; color: white !important; padding: 12px 24px;
    border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px; }
  .footer { color: #a1a1aa; font-size: 13px; margin-top: 24px; }
</style></head>
<body><div class="card">
  <h1>ClienteRadar IA</h1>
  <p>Hola <strong>${opts.name}</strong>,</p>
  <p><strong>${opts.inviterName}</strong> te ha invitado a unirte a <strong>${opts.orgName}</strong> en ClienteRadar IA.</p>
  <div class="creds">
    <p>📧 Email: <strong>${opts.to}</strong></p>
    <p>🔑 Contraseña temporal: <strong>${opts.tempPassword}</strong></p>
  </div>
  <p>Inicia sesión y cambia tu contraseña desde Configuración.</p>
  <a class="btn" href="${opts.appUrl}/login">Acceder a ClienteRadar IA →</a>
  <p class="footer">Si no esperabas esta invitación, puedes ignorar este email.</p>
</div></body></html>`

  const { error } = await resend.emails.send({
    from:    process.env.RESEND_FROM ?? "ClienteRadar IA <noreply@clienteradar.io>",
    to:      opts.to,
    subject: `Invitación a ${opts.orgName} en ClienteRadar IA`,
    html,
  })

  return !error
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: orgId } = await params
  const org = await getOrg(session.user.id, orgId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: orgId } },
  })
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
  }

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const { email, name, role } = parsed.data
  const normalizedEmail = email.toLowerCase().trim()

  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } })
  const tempPassword = randomPassword()
  const isNewUser    = !existingUser

  let user = existingUser
  if (!user) {
    const passwordHash = await bcrypt.hash(tempPassword, 12)
    user = await prisma.user.create({ data: { email: normalizedEmail, name, passwordHash } })
  }

  const alreadyMember = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: user.id, organizationId: orgId } },
  })
  if (alreadyMember) return NextResponse.json({ error: "User is already a member" }, { status: 409 })

  await prisma.membership.create({ data: { userId: user.id, organizationId: orgId, role } })

  // Try to send email — non-blocking failure
  const emailSent = isNewUser
    ? await sendInviteEmail({
        to:           normalizedEmail,
        name,
        orgName:      org.name,
        tempPassword,
        inviterName:  session.user.name ?? "Un administrador",
        appUrl:       process.env.NEXTAUTH_URL ?? "http://localhost:3000",
      })
    : false

  return NextResponse.json({
    data: {
      userId:       user.id,
      email:        normalizedEmail,
      isNewUser,
      emailSent,
      // Always return tempPassword so the admin can share manually if email fails
      tempPassword: isNewUser ? tempPassword : undefined,
    },
  }, { status: 201 })
}

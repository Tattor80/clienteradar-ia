import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

export async function GET() {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const accounts = await prisma.socialAccount.findMany({
    where: { organizationId: org.id },
    select: {
      id: true, platform: true, handle: true, displayName: true,
      status: true, externalId: true, pageId: true, createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  })

  return NextResponse.json({ data: accounts })
}

const CreateSchema = z.object({
  platform: z.enum(["instagram", "facebook", "whatsapp", "linkedin", "tiktok", "twitter", "other"]),
  handle: z.string().min(1).max(200),
  displayName: z.string().max(200).optional(),
  chatwootBaseUrl: z.string().url().startsWith("https://").optional(),
  chatwootAccountId: z.string().min(1).max(100).optional(),
  accessToken: z.string().min(1).max(5000).optional(),
}).superRefine((data, ctx) => {
  if (data.platform === "whatsapp" && (!data.chatwootBaseUrl || !data.chatwootAccountId || !data.accessToken)) {
    ctx.addIssue({ code: "custom", message: "WhatsApp necesita URL, ID de cuenta y token de Chatwoot." })
  }
})

export async function POST(req: Request) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = CreateSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  const { chatwootBaseUrl, chatwootAccountId, accessToken, ...accountData } = body.data
  let encryptedToken: string | undefined
  if (accessToken) {
    const { encryptSecret } = await import("@/lib/secrets")
    encryptedToken = encryptSecret(accessToken)
  }

  const data = {
    ...accountData,
    organizationId: org.id,
    ...(chatwootAccountId ? { pageId: chatwootAccountId, externalId: chatwootAccountId } : {}),
    ...(encryptedToken ? { accessToken: encryptedToken } : {}),
    ...(chatwootBaseUrl ? { metadata: { chatwootBaseUrl } } : {}),
  }
  const existing = chatwootAccountId
    ? await prisma.socialAccount.findFirst({
        where: { organizationId: org.id, platform: "whatsapp", pageId: chatwootAccountId },
        select: { id: true },
      })
    : null
  const account = existing
    ? await prisma.socialAccount.update({ where: { id: existing.id }, data })
    : await prisma.socialAccount.create({ data })

  return NextResponse.json({
    data: { id: account.id, platform: account.platform, handle: account.handle, displayName: account.displayName, status: account.status },
  }, { status: existing ? 200 : 201 })
}

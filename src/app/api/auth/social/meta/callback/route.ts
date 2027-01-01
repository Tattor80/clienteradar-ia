import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { prisma } from "@/lib/prisma"
import { verifyOAuthState } from "@/lib/oauth-state"
import { encryptSecret } from "@/lib/secrets"

const BASE = process.env.NEXTAUTH_URL!

function redirect(path: string) {
  return NextResponse.redirect(new URL(path, BASE))
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return redirect("/login")

  const { searchParams } = req.nextUrl
  const code = searchParams.get("code")
  const state = searchParams.get("state")
  const errorParam = searchParams.get("error")

  if (errorParam) return redirect("/settings?error=meta_denied")
  if (!code || !state) return redirect("/settings?error=meta_invalid")

  const organizationId = session.user.organizationId
  if (!organizationId || !verifyOAuthState(state, organizationId)) {
    return redirect("/settings?error=meta_mismatch")
  }

  const org = await getOrg(session.user.id, organizationId)
  if (!org) return redirect("/settings?error=meta_org")
  if (!process.env.TOKEN_ENCRYPTION_KEY) return redirect("/settings?error=security_not_configured")

  // Exchange code → short-lived token
  const tokenParams = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    redirect_uri: `${BASE}/api/auth/social/meta/callback`,
    code,
  })
  const shortRes = await fetch(
    `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams}`
  )
  const shortData = await shortRes.json()
  if (!shortData.access_token) return redirect("/settings?error=meta_token")

  // Exchange short-lived → long-lived (60 days)
  const llParams = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    fb_exchange_token: shortData.access_token,
  })
  const llRes = await fetch(
    `https://graph.facebook.com/v21.0/oauth/access_token?${llParams}`
  )
  const llData = await llRes.json()
  const userToken = llData.access_token ?? shortData.access_token
  const expiresIn = llData.expires_in ?? 5184000 // 60 days fallback

  // Get connected Facebook Pages (each has its own page-level token)
  const pagesRes = await fetch(
    `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token&access_token=${userToken}`
  )
  const pagesData = await pagesRes.json()

  const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000)

  for (const page of pagesData.data ?? []) {
    const existing = await prisma.socialAccount.findFirst({
      where: { organizationId: org.id, externalId: page.id, platform: "facebook" },
    })
    if (existing) {
      await prisma.socialAccount.update({
        where: { id: existing.id },
        data: {
          accessToken: encryptSecret(page.access_token),
          tokenExpiresAt,
          status: "active",
          displayName: page.name,
        },
      })
    } else {
      await prisma.socialAccount.create({
        data: {
          organizationId: org.id,
          platform: "facebook",
          handle: page.name.toLowerCase().replace(/\s+/g, "_"),
          displayName: page.name,
          externalId: page.id,
          pageId: page.id,
          accessToken: encryptSecret(page.access_token),
          tokenExpiresAt,
          status: "active",
        },
      })
    }

    // Attempt to fetch the linked Instagram Business Account
    const igRes = await fetch(
      `https://graph.facebook.com/v21.0/${page.id}?fields=instagram_business_account&access_token=${page.access_token}`
    ).then((r) => r.json()).catch(() => ({}))

    if (igRes.instagram_business_account?.id) {
      const igId = igRes.instagram_business_account.id
      const igProfile = await fetch(
        `https://graph.facebook.com/v21.0/${igId}?fields=username,name&access_token=${page.access_token}`
      ).then((r) => r.json()).catch(() => ({}))

      const igExisting = await prisma.socialAccount.findFirst({
        where: { organizationId: org.id, externalId: igId, platform: "instagram" },
      })
      if (igExisting) {
        await prisma.socialAccount.update({
          where: { id: igExisting.id },
          data: {
            accessToken: encryptSecret(page.access_token),
            tokenExpiresAt,
            status: "active",
            displayName: igProfile.name ?? igProfile.username,
          },
        })
      } else {
        await prisma.socialAccount.create({
          data: {
            organizationId: org.id,
            platform: "instagram",
            handle: igProfile.username ?? igId,
            displayName: igProfile.name ?? igProfile.username,
            externalId: igId,
            pageId: page.id,
            accessToken: encryptSecret(page.access_token),
            tokenExpiresAt,
            status: "active",
          },
        })
      }
    }
  }

  return redirect("/settings?success=meta_connected")
}

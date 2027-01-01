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

  if (errorParam) return redirect("/settings?error=linkedin_denied")
  if (!code || !state) return redirect("/settings?error=linkedin_invalid")

  const organizationId = session.user.organizationId
  if (!organizationId || !verifyOAuthState(state, organizationId)) {
    return redirect("/settings?error=linkedin_mismatch")
  }

  const org = await getOrg(session.user.id, organizationId)
  if (!org) return redirect("/settings?error=linkedin_org")
  if (!process.env.TOKEN_ENCRYPTION_KEY) return redirect("/settings?error=security_not_configured")

  // Exchange code → access token
  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: `${BASE}/api/auth/social/linkedin/callback`,
      client_id: process.env.LINKEDIN_CLIENT_ID!,
      client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
    }),
  })
  const tokenData = await tokenRes.json()
  if (!tokenData.access_token) return redirect("/settings?error=linkedin_token")

  const expiresIn = tokenData.expires_in ?? 5184000
  const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000)

  // Fetch LinkedIn profile
  const profileRes = await fetch("https://api.linkedin.com/v2/me?projection=(id,localizedFirstName,localizedLastName,profilePicture)", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })
  const profile = await profileRes.json()
  const displayName = [profile.localizedFirstName, profile.localizedLastName]
    .filter(Boolean)
    .join(" ") || "LinkedIn Account"

  const existing = await prisma.socialAccount.findFirst({
    where: { organizationId: org.id, externalId: profile.id, platform: "linkedin" },
  })

  if (existing) {
    await prisma.socialAccount.update({
      where: { id: existing.id },
      data: { accessToken: encryptSecret(tokenData.access_token), tokenExpiresAt, status: "active", displayName },
    })
  } else {
    await prisma.socialAccount.create({
      data: {
        organizationId: org.id,
        platform: "linkedin",
        handle: displayName.toLowerCase().replace(/\s+/g, "_"),
        displayName,
        externalId: profile.id,
        accessToken: encryptSecret(tokenData.access_token),
        tokenExpiresAt,
        status: "active",
      },
    })
  }

  return redirect("/settings?success=linkedin_connected")
}

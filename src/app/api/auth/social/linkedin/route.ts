import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { createOAuthState } from "@/lib/oauth-state"

export async function GET() {
  const session = await auth()
  if (!session?.user.organizationId) {
    return NextResponse.redirect(new URL("/login", process.env.NEXTAUTH_URL!))
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID
  if (!clientId) {
    return NextResponse.redirect(
      new URL("/settings?error=linkedin_not_configured", process.env.NEXTAUTH_URL!)
    )
  }

  if (!process.env.AUTH_SECRET && !process.env.NEXTAUTH_SECRET) {
    return NextResponse.redirect(new URL("/settings?error=security_not_configured", process.env.NEXTAUTH_URL!))
  }
  const state = createOAuthState(session.user.organizationId)

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/social/linkedin/callback`,
    scope: "r_liteprofile r_emailaddress w_member_social",
    state,
  })

  return NextResponse.redirect(
    `https://www.linkedin.com/oauth/v2/authorization?${params}`
  )
}

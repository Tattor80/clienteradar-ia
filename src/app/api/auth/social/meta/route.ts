import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { createOAuthState } from "@/lib/oauth-state"

export async function GET() {
  const session = await auth()
  if (!session?.user.organizationId) {
    return NextResponse.redirect(new URL("/login", process.env.NEXTAUTH_URL!))
  }

  const appId = process.env.META_APP_ID
  if (!appId) {
    return NextResponse.redirect(
      new URL("/settings?error=meta_not_configured", process.env.NEXTAUTH_URL!)
    )
  }

  if (!process.env.AUTH_SECRET && !process.env.NEXTAUTH_SECRET) {
    return NextResponse.redirect(new URL("/settings?error=security_not_configured", process.env.NEXTAUTH_URL!))
  }
  const state = createOAuthState(session.user.organizationId)

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/social/meta/callback`,
    scope: [
      "pages_messaging",
      "pages_manage_posts",
      "pages_manage_engagement",
      "pages_show_list",
      "pages_read_engagement",
      "instagram_basic",
      "instagram_content_publish",
      "instagram_manage_messages",
      "instagram_manage_comments",
    ].join(","),
    state,
    response_type: "code",
  })

  return NextResponse.redirect(
    `https://www.facebook.com/v21.0/dialog/oauth?${params}`
  )
}

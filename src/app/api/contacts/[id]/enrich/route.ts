import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { prisma } from "@/lib/prisma"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params

  const contact = await prisma.contact.findFirst({
    where: { id, organizationId: org.id },
  })
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const apiKey = process.env.HUNTER_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "HUNTER_API_KEY not configured" }, { status: 503 })
  }

  // Extract domain from email or sourceHandle
  const email = contact.email
  const domain = email?.includes("@") ? email.split("@")[1] : null
  if (!domain) {
    return NextResponse.json({ error: "Contact has no email with a domain" }, { status: 422 })
  }

  const res = await fetch(
    `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&limit=5&api_key=${apiKey}`
  )
  if (!res.ok) {
    return NextResponse.json({ error: "Hunter.io request failed" }, { status: 502 })
  }

  const json = await res.json() as {
    data?: {
      organization?: string
      description?: string
      linkedin?: string
      country?: string
      city?: string
    }
  }

  const data = json.data
  if (!data) return NextResponse.json({ error: "No data returned" }, { status: 502 })

  // Update contact with enriched info (only fill empty fields)
  const updates: Record<string, string> = {}
  if (!contact.company && data.organization) updates.company = data.organization

  if (Object.keys(updates).length > 0) {
    await prisma.contact.update({ where: { id }, data: updates })
  }

  return NextResponse.json({
    data: {
      organization: data.organization,
      description: data.description,
      linkedin: data.linkedin,
      country: data.country,
      city: data.city,
      fieldsUpdated: Object.keys(updates),
    },
  })
}

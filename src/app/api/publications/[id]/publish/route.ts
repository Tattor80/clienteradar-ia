import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { publishPublication } from "@/services/publication.service"

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  try {
    const publication = await publishPublication(id, org.id)
    return NextResponse.json({ data: publication })
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo publicar."
    const status = message === "Publicación no encontrada." ? 404 : 422
    return NextResponse.json({ error: message }, { status })
  }
}

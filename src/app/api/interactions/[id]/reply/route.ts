import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { replyToInteraction } from "@/services/reply.service"
import { z } from "zod"

const replySchema = z.object({ content: z.string().trim().min(1).max(5000) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const parsed = replySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Escribe una respuesta válida de hasta 5000 caracteres." }, { status: 422 })

  try {
    const { id } = await params
    const reply = await replyToInteraction(id, org.id, parsed.data.content)
    return NextResponse.json({ data: reply }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar la respuesta."
    return NextResponse.json({ error: message }, { status: message === "Interacción no encontrada." ? 404 : 422 })
  }
}

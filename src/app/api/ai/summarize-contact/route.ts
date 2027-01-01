import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

const PROMPT_VERSION = "v1.0"

const responseSchema = z.object({
  summary:    z.string().max(1000).catch(""),
  nextAction: z.string().max(300).catch(""),
})

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { contactId } = await req.json()
  if (!contactId) return NextResponse.json({ error: "contactId required" }, { status: 422 })

  const contact = await prisma.contact.findFirst({
    where: { id: contactId, organizationId: org.id },
    include: {
      interactions: {
        include: { analysis: true },
        orderBy: { receivedAt: "desc" },
        take: 10,
      },
      opportunities: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  })
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const interactionText = contact.interactions
    .map((i) => {
      const dir = i.direction === "inbound" ? "Ellos" : "Nosotros"
      const intent = i.analysis?.intent ? ` [${i.analysis.intent}]` : ""
      return `${dir} (${i.channel}${intent}): ${i.content.slice(0, 200)}`
    })
    .join("\n")

  const oppText = contact.opportunities
    .map((o) => `- ${o.title} (${o.stage})`)
    .join("\n")

  const prompt = `Eres un asistente de ventas. Resume la situación de este contacto y recomienda la próxima acción.

Contacto: ${contact.name}${contact.company ? ` — ${contact.company}` : ""}
Score: ${contact.score}/100 | Temperatura: ${contact.leadTemperature}

Últimas interacciones:
${interactionText || "Sin interacciones"}

Oportunidades:
${oppText || "Sin oportunidades"}

Responde ÚNICAMENTE con JSON:
{ "summary": "resumen en 2-3 frases", "nextAction": "próxima acción concreta en 1 frase" }`

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.2,
  })

  let raw: unknown
  try { raw = JSON.parse(completion.choices[0].message.content ?? "{}") }
  catch { return NextResponse.json({ error: "AI returned invalid JSON" }, { status: 502 }) }

  const safe = responseSchema.parse(raw)

  await Promise.all([
    prisma.contact.update({ where: { id: contactId }, data: { summary: safe.summary } }),
    prisma.aIInsight.create({
      data: {
        organizationId: org.id,
        entityType:     "Contact",
        entityId:       contactId,
        type:           "contact_summary",
        input:          { interactions: contact.interactions.length },
        output:         safe as never,
        model:          "gpt-4o-mini",
        promptVersion:  PROMPT_VERSION,
      },
    }),
  ])

  return NextResponse.json({ data: safe })
}

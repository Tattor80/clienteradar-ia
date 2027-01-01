import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

const PROMPT_VERSION = "v1.0"

const responseSchema = z.object({
  action:     z.string().max(300).catch("Revisar el contacto"),
  reasoning:  z.string().max(500).catch(""),
  urgency:    z.enum(["high", "medium", "low"]).catch("medium"),
  channel:    z.string().max(100).catch(""),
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
        take: 5,
      },
      opportunities: {
        where: { stage: { notIn: ["won", "lost"] } },
        orderBy: { updatedAt: "desc" },
        take: 3,
      },
      tasks: {
        where: { status: { in: ["pending", "in_progress"] } },
        orderBy: { dueAt: "asc" },
        take: 3,
      },
    },
  })
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const interactionSummary = contact.interactions
    .map((i) => {
      const a = i.analysis
      return `- ${i.channel} | intent: ${a?.intent ?? "unknown"} | urgency: ${a?.urgency ?? "?"} | signal: ${a?.buyingSignal ? "YES" : "no"}`
    })
    .join("\n")

  const oppSummary = contact.opportunities
    .map((o) => `- ${o.title} (${o.stage}, ${o.probability}%)`)
    .join("\n")

  const taskSummary = contact.tasks
    .map((t) => `- ${t.title} (${t.status}${t.dueAt ? `, due: ${t.dueAt.toLocaleDateString("es-ES")}` : ""})`)
    .join("\n")

  const prompt = `Eres un coach de ventas senior. Analiza la situación de este contacto y recomienda la próxima mejor acción concreta.

Contacto: ${contact.name}${contact.company ? ` — ${contact.company}` : ""}
Score: ${contact.score}/100 | Temperatura: ${contact.leadTemperature}
Resumen actual: ${contact.summary ?? "No disponible"}

Últimas interacciones:
${interactionSummary || "Ninguna"}

Oportunidades activas:
${oppSummary || "Ninguna"}

Tareas pendientes:
${taskSummary || "Ninguna"}

Responde ÚNICAMENTE con JSON:
{
  "action": "acción concreta en 1 frase (qué hacer exactamente)",
  "reasoning": "por qué esta acción en 1-2 frases",
  "urgency": "high|medium|low",
  "channel": "canal recomendado para la acción (instagram, whatsapp, email, llamada, etc.)"
}`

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

  // Persist as AIInsight and update nextAction on the active opportunity if any
  await Promise.all([
    prisma.aIInsight.create({
      data: {
        organizationId: org.id,
        entityType:    "Contact",
        entityId:      contactId,
        type:          "next_best_action",
        input:         { score: contact.score, interactions: contact.interactions.length },
        output:        safe as never,
        model:         "gpt-4o-mini",
        promptVersion: PROMPT_VERSION,
      },
    }),
    contact.opportunities[0]
      ? prisma.opportunity.update({
          where: { id: contact.opportunities[0].id },
          data:  { nextAction: safe.action },
        })
      : Promise.resolve(),
  ])

  return NextResponse.json({ data: safe })
}

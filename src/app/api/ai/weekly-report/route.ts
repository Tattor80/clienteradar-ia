import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

const PROMPT_VERSION = "v1.0"

const reportSchema = z.object({
  headline:      z.string().max(200).catch("Informe semanal"),
  wins:          z.array(z.string().max(300)).max(5).catch([]),
  risks:         z.array(z.string().max(300)).max(5).catch([]),
  actions:       z.array(z.string().max(300)).max(5).catch([]),
  opportunityOfWeek: z.string().max(300).catch(""),
})

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [newInteractions, newOpportunities, wonOpps, lostOpps, hotLeads, unhandled] =
    await Promise.all([
      prisma.interaction.count({ where: { organizationId: org.id, receivedAt: { gte: since } } }),
      prisma.opportunity.count({ where: { organizationId: org.id, createdAt: { gte: since } } }),
      prisma.opportunity.findMany({
        where: { organizationId: org.id, stage: "won", updatedAt: { gte: since } },
        select: { title: true, valueEstimated: true },
      }),
      prisma.opportunity.findMany({
        where: { organizationId: org.id, stage: "lost", updatedAt: { gte: since } },
        select: { title: true, valueEstimated: true },
      }),
      prisma.contact.findMany({
        where: { organizationId: org.id, leadTemperature: "hot", updatedAt: { gte: since } },
        select: { name: true, score: true },
        orderBy: { score: "desc" },
        take: 5,
      }),
      prisma.interaction.count({
        where: { organizationId: org.id, handledAt: null, direction: "inbound" },
      }),
    ])

  const wonText  = wonOpps.map((o) => `${o.title} (${o.valueEstimated ?? "?"}€)`).join(", ") || "Ninguna"
  const lostText = lostOpps.map((o) => `${o.title} (${o.valueEstimated ?? "?"}€)`).join(", ") || "Ninguna"
  const hotText  = hotLeads.map((c) => `${c.name} (score ${c.score})`).join(", ") || "Ninguno"

  const prompt = `Eres un analista de ventas senior. Genera un informe semanal accionable para el equipo comercial.

Datos de la semana (últimos 7 días):
- Nuevas interacciones: ${newInteractions}
- Nuevas oportunidades: ${newOpportunities}
- Oportunidades ganadas: ${wonText}
- Oportunidades perdidas: ${lostText}
- Leads calientes nuevos: ${hotText}
- Mensajes sin gestionar: ${unhandled}

Responde ÚNICAMENTE con JSON:
{
  "headline": "titular del informe en 1 frase impactante",
  "wins": ["logro 1", "logro 2"],
  "risks": ["riesgo 1", "riesgo 2"],
  "actions": ["acción prioritaria 1", "acción 2", "acción 3"],
  "opportunityOfWeek": "la oportunidad más importante de la semana y por qué"
}`

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.3,
  })

  let raw: unknown
  try { raw = JSON.parse(completion.choices[0].message.content ?? "{}") }
  catch { return NextResponse.json({ error: "AI returned invalid JSON" }, { status: 502 }) }

  const safe = reportSchema.parse(raw)

  await prisma.aIInsight.create({
    data: {
      organizationId: org.id,
      entityType:    "Organization",
      entityId:      org.id,
      type:          "weekly_report",
      input:         { newInteractions, newOpportunities, wonOpps: wonOpps.length, lostOpps: lostOpps.length },
      output:        safe as never,
      model:         "gpt-4o-mini",
      promptVersion: PROMPT_VERSION,
    },
  })

  return NextResponse.json({ data: safe })
}

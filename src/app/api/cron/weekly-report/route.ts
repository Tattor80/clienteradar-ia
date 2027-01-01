import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

// Protected: only Vercel Cron or services with CRON_SECRET can call this
export async function GET(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret") ?? req.nextUrl.searchParams.get("secret")
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const PROMPT_VERSION = "v1.0"
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

  const reportSchema = z.object({
    headline:          z.string().max(200).catch("Informe semanal"),
    wins:              z.array(z.string().max(300)).max(5).catch([]),
    risks:             z.array(z.string().max(300)).max(5).catch([]),
    actions:           z.array(z.string().max(300)).max(5).catch([]),
    opportunityOfWeek: z.string().max(300).catch(""),
  })

  const orgs = await prisma.organization.findMany({ select: { id: true, name: true } })
  const results: { orgId: string; ok: boolean }[] = []

  for (const org of orgs) {
    try {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      const [newInteractions, newOpportunities, wonOpps, lostOpps, hotLeads, unhandled] =
        await Promise.all([
          prisma.interaction.count({ where: { organizationId: org.id, receivedAt: { gte: since } } }),
          prisma.opportunity.count({ where: { organizationId: org.id, createdAt: { gte: since } } }),
          prisma.opportunity.findMany({ where: { organizationId: org.id, stage: "won", updatedAt: { gte: since } }, select: { title: true, valueEstimated: true } }),
          prisma.opportunity.findMany({ where: { organizationId: org.id, stage: "lost", updatedAt: { gte: since } }, select: { title: true, valueEstimated: true } }),
          prisma.contact.findMany({ where: { organizationId: org.id, leadTemperature: "hot", updatedAt: { gte: since } }, select: { name: true, score: true }, take: 5 }),
          prisma.interaction.count({ where: { organizationId: org.id, handledAt: null, direction: "inbound" } }),
        ])

      if (newInteractions === 0 && newOpportunities === 0) continue // skip inactive orgs

      const prompt = `Genera un informe semanal para la organización "${org.name}".
Nuevas interacciones: ${newInteractions} | Nuevas oportunidades: ${newOpportunities}
Ganadas: ${wonOpps.map((o) => o.title).join(", ") || "ninguna"}
Perdidas: ${lostOpps.map((o) => o.title).join(", ") || "ninguna"}
Leads calientes: ${hotLeads.map((c) => c.name).join(", ") || "ninguno"}
Sin gestionar: ${unhandled}
Responde ÚNICAMENTE con JSON: { "headline": "...", "wins": [], "risks": [], "actions": [], "opportunityOfWeek": "..." }`

      const completion = await client.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3,
      })

      const raw = JSON.parse(completion.choices[0].message.content ?? "{}")
      const safe = reportSchema.parse(raw)

      await prisma.aIInsight.create({
        data: {
          organizationId: org.id,
          entityType:     "Organization",
          entityId:       org.id,
          type:           "weekly_report",
          input:          { newInteractions, newOpportunities, wonOpps: wonOpps.length, lostOpps: lostOpps.length, source: "cron" },
          output:         safe as never,
          model:          "gpt-4o-mini",
          promptVersion:  PROMPT_VERSION,
        },
      })

      results.push({ orgId: org.id, ok: true })
    } catch {
      results.push({ orgId: org.id, ok: false })
    }
  }

  return NextResponse.json({ data: { processed: results.length, results } })
}

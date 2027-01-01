import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { recalculateContactScore } from "@/services/scoring.service"
import { isInternalRequest } from "@/lib/request-security"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

const PROMPT_VERSION = "v1.0"

// Validates and sanitizes the AI response before touching the database
const aiResponseSchema = z.object({
  intent: z.enum([
    "purchase_interest","price_inquiry","support_request","complaint",
    "general_question","spam","compliment","referral","unknown",
  ]).catch("unknown"),
  sentiment: z.enum(["positive","neutral","negative"]).catch("neutral"),
  urgency:   z.enum(["high","medium","low"]).catch("low"),
  buyingSignal:    z.boolean().catch(false),
  suggestedAction: z.string().max(500).optional().catch(undefined),
  suggestedReply:  z.string().max(2000).optional().catch(undefined),
  confidence:      z.number().min(0).max(1).catch(0),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const internal = isInternalRequest(req)
  const session = internal ? null : await auth()
  if (!internal && !session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params

  const interaction = await prisma.interaction.findFirst({
    where: internal ? { id } : {
      id,
      organization: { memberships: { some: { userId: session!.user.id } } },
    },
  })

  if (!interaction) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const existing = await prisma.interactionAnalysis.findUnique({ where: { interactionId: id } })
  if (existing) return NextResponse.json({ data: existing })

  const systemPrompt = `Eres un asistente de ventas experto. Analiza el siguiente mensaje y responde ÚNICAMENTE con un JSON válido con estos campos:
{
  "intent": "purchase_interest|price_inquiry|support_request|complaint|general_question|spam|compliment|referral|unknown",
  "sentiment": "positive|neutral|negative",
  "urgency": "high|medium|low",
  "buyingSignal": true|false,
  "suggestedAction": "string breve con la acción recomendada",
  "suggestedReply": "string con una respuesta sugerida en el mismo idioma del mensaje",
  "confidence": 0.0-1.0
}`

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: interaction.content },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  })

  let rawJson: unknown
  try {
    rawJson = JSON.parse(completion.choices[0].message.content ?? "{}")
  } catch {
    return NextResponse.json({ error: "AI returned invalid JSON" }, { status: 502 })
  }

  // Safe parse: unknown fields are stripped, invalid enums fall back to defaults
  const safe = aiResponseSchema.parse(rawJson)

  const analysis = await prisma.interactionAnalysis.create({
    data: {
      interactionId:   id,
      intent:          safe.intent,
      sentiment:       safe.sentiment,
      urgency:         safe.urgency,
      buyingSignal:    safe.buyingSignal,
      suggestedAction: safe.suggestedAction,
      suggestedReply:  safe.suggestedReply,
      confidence:      safe.confidence,
      model:           "gpt-4o-mini",
      promptVersion:   PROMPT_VERSION,
    },
  })

  await prisma.aIInsight.create({
    data: {
      organizationId: interaction.organizationId,
      entityType:     "Interaction",
      entityId:       id,
      type:           "lead_score",
      input:          { content: interaction.content },
      output:         safe as never,
      model:          "gpt-4o-mini",
      promptVersion:  PROMPT_VERSION,
    },
  })

  // Background: score recalculation + urgent email alert
  if (interaction.contactId) {
    recalculateContactScore(interaction.contactId, interaction.organizationId).catch(console.error)
  }

  if (safe.urgency === "high" && safe.buyingSignal && process.env.RESEND_API_KEY) {
    sendUrgentAlert(interaction.organizationId, interaction.content, safe.suggestedAction ?? "").catch(console.error)
  }

  return NextResponse.json({ data: analysis })
}

async function sendUrgentAlert(orgId: string, content: string, action: string) {
  try {
    const admins = await (await import("@/lib/prisma")).prisma.membership.findMany({
      where:   { organizationId: orgId, role: { in: ["owner", "admin"] } },
      include: { user: { select: { email: true, name: true } } },
    })

    const emails = admins.map((m) => m.user.email).filter(Boolean) as string[]
    if (emails.length === 0) return

    const { Resend } = await import("resend")
    const resend = new Resend(process.env.RESEND_API_KEY)

    await resend.emails.send({
      from:    process.env.RESEND_FROM ?? "ClienteRadar IA <noreply@clienteradar.io>",
      to:      emails,
      subject: "🔥 Lead urgente con señal de compra detectado",
      html:    `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#4f46e5">ClienteRadar IA — Alerta urgente</h2>
        <p>Se ha detectado un <strong>lead con señal de compra y urgencia alta</strong>.</p>
        <div style="background:#f4f4f5;border-radius:8px;padding:16px;margin:16px 0">
          <p style="margin:0;font-size:14px;color:#374151"><strong>Mensaje:</strong> ${content.slice(0, 300)}</p>
          ${action ? `<p style="margin:8px 0 0;font-size:14px;color:#4f46e5"><strong>Acción sugerida:</strong> ${action}</p>` : ""}
        </div>
        <a href="${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/inbox"
           style="display:inline-block;background:#4f46e5;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600">
          Ver en la Bandeja →
        </a>
      </div>`,
    })
  } catch { /* non-blocking */ }
}

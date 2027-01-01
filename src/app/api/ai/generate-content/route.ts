import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import OpenAI from "openai"
import { z } from "zod"

export const dynamic = "force-dynamic"

const PROMPT_VERSION = "v1.0"

const inputSchema = z.object({
  topic:       z.string().min(2).max(300),
  platform:    z.string().max(50).default("instagram"),
  objective:   z.enum(["awareness","engagement","leads","sales","retention"]).default("leads"),
  funnelStage: z.enum(["top","middle","bottom"]).default("top"),
  tone:        z.enum(["profesional","cercano","urgente","inspirador"]).default("cercano"),
  sector:      z.string().max(100).optional(),
})

const responseSchema = z.object({
  title:          z.string().max(200).catch(""),
  body:           z.string().max(2000).catch(""),
  hashtags:       z.array(z.string()).max(15).catch([]),
  cta:            z.string().max(200).catch(""),
  format:         z.enum(["image","video","carousel","reel","story","text","link"]).catch("image"),
  postingTip:     z.string().max(300).catch(""),
})

const FUNNEL_LABEL: Record<string, string> = {
  top: "atracción (usuario no nos conoce)",
  middle: "consideración (evalúa opciones)",
  bottom: "conversión (listo para comprar)",
}

const OBJECTIVE_LABEL: Record<string, string> = {
  awareness: "reconocimiento de marca",
  engagement: "interacción y comunidad",
  leads: "captación de leads",
  sales: "ventas directas",
  retention: "fidelización de clientes",
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json()
  const parsed = inputSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const { topic, platform, objective, funnelStage, tone, sector } = parsed.data

  const prompt = `Eres un experto en marketing de contenidos para redes sociales. Crea una publicación de alto rendimiento.

Parámetros:
- Tema: ${topic}
- Red social: ${platform}
- Objetivo: ${OBJECTIVE_LABEL[objective]}
- Etapa del embudo: ${FUNNEL_LABEL[funnelStage]}
- Tono: ${tone}
${sector ? `- Sector: ${sector}` : ""}

Reglas:
- El cuerpo debe estar adaptado al formato y límite de ${platform}
- Incluye un CTA claro y directo
- Los hashtags deben ser relevantes y con buen volumen de búsqueda
- Recomienda el formato de publicación más efectivo para este objetivo
- El postingTip es un consejo de publicación (mejor hora, frecuencia, etc.)

Responde ÚNICAMENTE con JSON:
{
  "title": "título interno para identificar la publicación",
  "body": "texto completo de la publicación listo para publicar",
  "hashtags": ["hashtag1", "hashtag2"],
  "cta": "llamada a la acción específica",
  "format": "image|video|carousel|reel|story|text|link",
  "postingTip": "consejo de publicación"
}`

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.7,
  })

  let raw: unknown
  try { raw = JSON.parse(completion.choices[0].message.content ?? "{}") }
  catch { return NextResponse.json({ error: "AI returned invalid JSON" }, { status: 502 }) }

  const safe = responseSchema.parse(raw)
  return NextResponse.json({ data: { ...safe, promptVersion: PROMPT_VERSION } })
}

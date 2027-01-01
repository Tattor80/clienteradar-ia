import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import PDFDocument from "pdfkit"

export const runtime = "nodejs"

function px(mm: number) { return mm * 2.835 }

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // last 30 days

  const [contacts, interactions, activeOpps, won, lost, hotLeads, buyingSignals, topPubs, lostOpps] =
    await Promise.all([
      prisma.contact.count({ where: { organizationId: org.id } }),
      prisma.interaction.count({ where: { organizationId: org.id } }),
      prisma.opportunity.count({ where: { organizationId: org.id, stage: { notIn: ["won","lost"] } } }),
      prisma.opportunity.findMany({ where: { organizationId: org.id, stage: "won" }, select: { valueEstimated: true } }),
      prisma.opportunity.count({ where: { organizationId: org.id, stage: "lost" } }),
      prisma.contact.count({ where: { organizationId: org.id, leadTemperature: "hot" } }),
      prisma.interaction.count({ where: { organizationId: org.id, analysis: { buyingSignal: true } } }),
      prisma.publication.findMany({
        where: { organizationId: org.id },
        include: { metrics: { orderBy: { metricDate: "desc" }, take: 1 } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.opportunity.findMany({
        where: { organizationId: org.id, stage: "lost", updatedAt: { gte: since } },
        include: { contact: { select: { name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
    ])

  const wonValue = won.reduce((s, o) => s + Number(o.valueEstimated ?? 0), 0)
  const winRate  = (won.length + lost) > 0 ? Math.round((won.length / (won.length + lost)) * 100) : 0
  const lostValue = lostOpps.reduce((s, o) => s + Number((o as { valueEstimated?: unknown }).valueEstimated ?? 0), 0)

  // ── Build PDF ──────────────────────────────────────────────────────────────
  const doc = new PDFDocument({ size: "A4", margin: px(15), info: { Title: `Informe — ${org.name}` } })
  const chunks: Buffer[] = []
  doc.on("data", (c: Buffer) => chunks.push(c))

  const W      = doc.page.width
  const MARGIN = px(15)
  const INDIGO = "#4F46E5"
  const ZINC   = "#71717A"
  const DARK   = "#18181B"
  const date   = new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "long", year: "numeric" })

  // Header band
  doc.rect(0, 0, W, px(28)).fill(INDIGO)
  doc.fillColor("white").fontSize(18).font("Helvetica-Bold")
    .text("ClienteRadar IA", MARGIN, px(6))
  doc.fontSize(10).font("Helvetica")
    .text(`Informe de resultados — ${org.name}`, MARGIN, px(16))
  doc.text(date, { align: "right" }).moveDown(0)

  let y = px(34)

  function section(title: string) {
    doc.fillColor(INDIGO).fontSize(11).font("Helvetica-Bold")
      .text(title, MARGIN, y)
    y += px(7)
    doc.moveTo(MARGIN, y).lineTo(W - MARGIN, y).strokeColor(INDIGO).lineWidth(0.5).stroke()
    y += px(4)
  }

  function row(label: string, value: string, highlight = false) {
    doc.fillColor(highlight ? INDIGO : DARK).fontSize(10).font(highlight ? "Helvetica-Bold" : "Helvetica")
      .text(label, MARGIN, y, { width: px(80) })
    doc.fillColor(highlight ? INDIGO : DARK).font("Helvetica-Bold")
      .text(value, MARGIN + px(85), y)
    y += px(7)
  }

  // KPIs
  section("Resumen general")
  row("Contactos totales",      contacts.toString())
  row("Interacciones totales",  interactions.toString())
  row("Oportunidades activas",  activeOpps.toString())
  row("Oportunidades ganadas",  `${won.length}  (${wonValue.toLocaleString("es-ES")} €)`, true)
  row("Win rate",               `${winRate}%`, winRate >= 50)
  row("Leads calientes",        hotLeads.toString())
  row("Señales de compra IA",   buyingSignals.toString())
  y += px(4)

  // Top publicaciones
  section("Top publicaciones por leads")
  if (topPubs.length === 0) {
    doc.fillColor(ZINC).fontSize(9).text("Sin publicaciones registradas.", MARGIN, y)
    y += px(7)
  } else {
    for (const p of topPubs) {
      const m = p.metrics[0]
      const leads = m?.leadsGenerated ?? 0
      const title = (p.title ?? p.body).slice(0, 55)
      doc.fillColor(DARK).fontSize(9).font("Helvetica").text(`• ${title}`, MARGIN, y, { width: px(120) })
      doc.fillColor(leads > 0 ? INDIGO : ZINC).font("Helvetica-Bold")
        .text(`${leads} leads`, MARGIN + px(125), y)
      y += px(6)
    }
  }
  y += px(4)

  // Radar perdidas
  section(`Radar de oportunidades perdidas — últimos 30 días`)
  if (lostOpps.length === 0) {
    doc.fillColor(ZINC).fontSize(9).text("Sin oportunidades perdidas en el período.", MARGIN, y)
    y += px(7)
  } else {
    doc.fillColor(ZINC).fontSize(8)
      .text(`Valor total en riesgo: ${lostValue.toLocaleString("es-ES")} €`, MARGIN, y)
    y += px(6)
    for (const o of lostOpps) {
      doc.fillColor(DARK).fontSize(9).font("Helvetica")
        .text(`• ${o.title} — ${o.contact.name}`, MARGIN, y, { width: px(130) })
      const val = Number((o as { valueEstimated?: unknown }).valueEstimated ?? 0)
      doc.fillColor("#DC2626").font("Helvetica-Bold")
        .text(val > 0 ? `${val.toLocaleString("es-ES")} €` : "—", MARGIN + px(135), y)
      y += px(6)
    }
  }

  // Footer
  doc.fillColor(ZINC).fontSize(8)
    .text(`Generado por ClienteRadar IA · ${date}`, MARGIN, doc.page.height - px(12), { align: "center", width: W - MARGIN * 2 })

  doc.end()
  await new Promise<void>((resolve) => doc.on("end", resolve))

  const pdf = Buffer.concat(chunks)
  const filename = `informe-${org.slug}-${new Date().toISOString().slice(0, 10)}.pdf`

  return new Response(pdf, {
    headers: {
      "Content-Type":        "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length":      pdf.length.toString(),
    },
  })
}

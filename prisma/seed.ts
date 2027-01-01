import { Pool } from "pg"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../src/generated/prisma/client"
import bcrypt from "bcryptjs"
import "dotenv/config"

if (process.env.NODE_ENV === "production") {
  console.error("❌ Seed is not allowed in production. Aborting.")
  process.exit(1)
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

async function main() {
  const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "password123"
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12)

  const user = await prisma.user.upsert({
    where: { email: "demo@clienteradar.io" },
    update: {},
    create: {
      name: "Demo User",
      email: "demo@clienteradar.io",
      passwordHash,
    },
  })

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@clienteradar.io" },
    update: {},
    create: {
      name: "Admin User",
      email: "admin@clienteradar.io",
      passwordHash,
    },
  })

  const org = await prisma.organization.upsert({
    where: { slug: "demo-org" },
    update: {},
    create: {
      name: "Demo Empresa",
      slug: "demo-org",
      sector: "servicios",
      memberships: {
        create: { userId: user.id, role: "owner" },
      },
    },
  })

  // Add admin to org if not already a member
  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: adminUser.id, organizationId: org.id } },
    update: {},
    create: { userId: adminUser.id, organizationId: org.id, role: "admin" },
  })

  // Sample contacts
  const contact1 = await prisma.contact.create({
    data: {
      organizationId: org.id,
      name: "María García",
      company: "Consultora MG",
      email: "maria@mg.es",
      sourcePlatform: "instagram",
      sourceHandle: "@mariagarcia",
      leadTemperature: "hot",
      score: 75,
    },
  })

  const contact2 = await prisma.contact.create({
    data: {
      organizationId: org.id,
      name: "Carlos López",
      sourcePlatform: "linkedin",
      sourceHandle: "carloslopez",
      leadTemperature: "warm",
      score: 40,
    },
  })

  // Sample interactions
  const i1 = await prisma.interaction.create({
    data: {
      organizationId: org.id,
      contactId: contact1.id,
      channel: "instagram_dm",
      type: "message",
      content: "Hola, vi tu publicación sobre el servicio de consultoría. ¿Cuánto cuesta el paquete completo? Me interesa empezar este mes.",
      direction: "inbound",
    },
  })

  await prisma.interactionAnalysis.create({
    data: {
      interactionId: i1.id,
      intent: "price_inquiry",
      sentiment: "positive",
      urgency: "high",
      buyingSignal: true,
      suggestedAction: "Responder con presupuesto en menos de 2 horas",
      suggestedReply: "¡Hola María! Gracias por tu interés. El paquete completo tiene un coste de X€/mes. ¿Te viene bien una llamada esta semana para explicarte todo en detalle?",
      confidence: 0.92,
      model: "seed",
      promptVersion: "v1.0",
    },
  })

  const i2 = await prisma.interaction.create({
    data: {
      organizationId: org.id,
      contactId: contact2.id,
      channel: "linkedin_message",
      type: "message",
      content: "Interesante publicación. ¿Trabajan con empresas de tecnología?",
      direction: "inbound",
    },
  })

  await prisma.interactionAnalysis.create({
    data: {
      interactionId: i2.id,
      intent: "general_question",
      sentiment: "positive",
      urgency: "medium",
      buyingSignal: false,
      suggestedAction: "Responder y cualificar sector",
      suggestedReply: "¡Hola Carlos! Sí, trabajamos con empresas de tecnología. ¿En qué tipo de proyecto estás pensando?",
      confidence: 0.78,
      model: "seed",
      promptVersion: "v1.0",
    },
  })

  // Sample opportunity
  await prisma.opportunity.create({
    data: {
      organizationId: org.id,
      contactId: contact1.id,
      title: "Consultoría mensual — María García",
      serviceInterest: "Consultoría estratégica",
      valueEstimated: 1500,
      stage: "proposal",
      probability: 65,
      sourcePlatform: "instagram",
      ownerId: user.id,
      nextAction: "Enviar propuesta económica",
    },
  })

  // Sample publication
  await prisma.publication.create({
    data: {
      organizationId: org.id,
      title: "Cómo multiplicar tus ventas con redes sociales",
      body: "¿Sabes que el 73% de los negocios que usan redes sociales estratégicamente aumentan sus ventas? Te contamos cómo...",
      format: "image",
      objective: "leads",
      status: "published",
      publishedAt: new Date(),
      metrics: {
        create: {
          impressions: 4200,
          reach: 3100,
          likes: 87,
          comments: 12,
          messagesGenerated: 8,
          leadsGenerated: 3,
          opportunitiesGenerated: 1,
        },
      },
    },
  })

  // ── Sector templates ─────────────────────────────────────────────────────────
  const sectorTemplates = [
    {
      name:   "Consultoría y servicios profesionales",
      sector: "servicios profesionales",
      defaultPipeline:   ["Primer contacto","Diagnóstico","Propuesta","Negociación","Cierre"],
      defaultTags:       ["consultoría","proyecto","retainer","formación"],
      defaultQuestions:  ["¿Cuál es tu principal problema a resolver?","¿Cuándo necesitas empezar?","¿Tienes presupuesto definido?"],
      defaultReplies:    ["Hola! Gracias por contactarnos. ¿Tienes 15 minutos esta semana para contarme más sobre tu situación?","Entendido. Te envío nuestra propuesta personalizada en las próximas 24h."],
      defaultCampaignIdeas: ["Casos de éxito de clientes","Tips semanales de productividad","Webinar gratuito de diagnóstico"],
    },
    {
      name:   "Ecommerce y tienda online",
      sector: "ecommerce",
      defaultPipeline:   ["Interesado","Consulta producto","Presupuesto","Carrito","Compra"],
      defaultTags:       ["producto","descuento","envío","devolución"],
      defaultQuestions:  ["¿Qué producto te interesa?","¿Es para uso personal o regalo?","¿Cuál es tu talla / medida?"],
      defaultReplies:    ["¡Hola! Ese producto está disponible ahora mismo. ¿Te ayudo a completar tu pedido?","Tenemos un descuento del 10% activo esta semana. ¿Quieres aprovecharlo?"],
      defaultCampaignIdeas: ["Flash sale 48h","Lanzamiento de nueva colección","Guía de tallas interactiva"],
    },
    {
      name:   "Inmobiliaria",
      sector: "inmobiliaria",
      defaultPipeline:   ["Captación","Visita programada","Visita realizada","Oferta","Firma"],
      defaultTags:       ["compra","alquiler","inversión","reforma"],
      defaultQuestions:  ["¿Buscas para comprar o alquilar?","¿Cuál es tu presupuesto máximo?","¿En qué zona prefieres?","¿Cuándo necesitas mudarte?"],
      defaultReplies:    ["Gracias por tu interés. ¿Cuándo podríamos programar una visita?","Tengo varias opciones que encajan con lo que buscas. ¿Puedo llamarte hoy?"],
      defaultCampaignIdeas: ["Tour virtual de propiedades","Guía de barrios para compradores","Tips para primeros compradores"],
    },
    {
      name:   "Salud y bienestar",
      sector: "salud y bienestar",
      defaultPipeline:   ["Consulta","Primera cita","Tratamiento","Seguimiento","Fidelización"],
      defaultTags:       ["tratamiento","cita","seguimiento","nutrición","fitness"],
      defaultQuestions:  ["¿Cuál es tu objetivo principal?","¿Tienes alguna condición médica relevante?","¿Has trabajado antes con un especialista?"],
      defaultReplies:    ["Hola! Te ayudamos a alcanzar tu objetivo. ¿Tienes disponibilidad esta semana para una consulta inicial gratuita?","Perfecto, te asigno con nuestra especialista. ¿Mañana a las 10h te viene bien?"],
      defaultCampaignIdeas: ["Reto de 21 días","Testimonios de transformación","Consejos semanales de bienestar"],
    },
    {
      name:   "Educación y formación",
      sector: "educación",
      defaultPipeline:   ["Interés","Prueba gratuita","Matrícula","Activo","Graduado"],
      defaultTags:       ["curso","beca","certificado","empresa","particular"],
      defaultQuestions:  ["¿Qué quieres aprender?","¿Es para mejorar profesionalmente o cambiar de carrera?","¿Cuántas horas a la semana puedes dedicar?"],
      defaultReplies:    ["¡Hola! Te contamos todo sobre el programa. ¿Quieres acceder a una clase de prueba gratuita?","Tenemos financiación 0% para este curso. ¿Quieres que te explique las opciones?"],
      defaultCampaignIdeas: ["Masterclass gratuita","Historias de éxito de alumnos","Early bird para próxima edición"],
    },
    {
      name:   "Restauración y hostelería",
      sector: "restauración y hostelería",
      defaultPipeline:   ["Consulta","Reserva","Confirmada","En local","Fidelizado"],
      defaultTags:       ["reserva","evento","menú","catering","grupo"],
      defaultQuestions:  ["¿Para cuántas personas es la reserva?","¿Es para alguna ocasión especial?","¿Tenéis restricciones alimentarias?"],
      defaultReplies:    ["¡Hola! Tenemos mesa disponible. ¿Te confirmo la reserva para ese día?","Perfecto, queda todo anotado. ¡Te esperamos! 🍽️"],
      defaultCampaignIdeas: ["Menú de temporada","Oferta cumpleaños","Maridaje especial fin de semana"],
    },
  ]

  for (const t of sectorTemplates) {
    await prisma.sectorTemplate.upsert({
      where: { id: t.sector.replace(/\s+/g, "-") },
      update: t,
      create: { id: t.sector.replace(/\s+/g, "-"), ...t },
    })
  }

  console.log("✅ Seed completado")
  console.log("   Owner → demo@clienteradar.io")
  console.log("   Admin → admin@clienteradar.io")
  console.log("   Password:", process.env.SEED_PASSWORD ?? "password123")
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())

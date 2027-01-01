import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOrg } from "@/lib/tenant"
import { z } from "zod"

const schema = z.object({
  title:           z.string().min(1).max(200),
  serviceInterest: z.string().max(200).optional(),
  valueEstimated:  z.number().positive().optional(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!session.user.organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 })

  const { id } = await params
  const org = await getOrg(session.user.id, session.user.organizationId)
  if (!org) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const interaction = await prisma.interaction.findFirst({
    where: { id, organizationId: org.id },
  })
  if (!interaction) return NextResponse.json({ error: "Not found" }, { status: 404 })
  if (!interaction.contactId) {
    return NextResponse.json({ error: "Interaction must be linked to a contact first" }, { status: 422 })
  }

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const [opportunity] = await prisma.$transaction([
    prisma.opportunity.create({
      data: {
        organizationId:      org.id,
        contactId:           interaction.contactId,
        title:               parsed.data.title,
        serviceInterest:     parsed.data.serviceInterest,
        valueEstimated:      parsed.data.valueEstimated,
        sourcePlatform:      interaction.channel.includes("instagram") ? "instagram"
                           : interaction.channel.includes("facebook") ? "facebook"
                           : interaction.channel.includes("whatsapp") ? "whatsapp"
                           : interaction.channel.includes("linkedin") ? "linkedin"
                           : undefined,
        ownerId:             session.user.id,
      },
    }),
    prisma.interaction.update({
      where: { id },
      data:  { handledAt: new Date() },
    }),
  ])

  return NextResponse.json({ data: opportunity }, { status: 201 })
}

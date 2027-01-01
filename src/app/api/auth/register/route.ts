import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { z } from "zod"

// In-memory rate limiter — swap for Redis in production
const attempts = new Map<string, { count: number; resetAt: number }>()
const WINDOW_MS = 15 * 60 * 1000 // 15 min
const MAX_ATTEMPTS = 5

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = attempts.get(ip)

  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  if (entry.count >= MAX_ATTEMPTS) return false
  entry.count++
  return true
}

const schema = z.object({
  name:             z.string().min(2).max(100),
  email:            z.email(),
  password:         z.string().min(8).max(128),
  organizationName: z.string().min(2).max(100),
})

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Demasiados intentos. Inténtalo en 15 minutos." },
      { status: 429 }
    )
  }

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const { name, email, password, organizationName } = parsed.data

  // Normalize email to prevent duplicate registrations via case variations
  const normalizedEmail = email.toLowerCase().trim()

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } })
  if (existing) return NextResponse.json({ error: "Email already registered" }, { status: 409 })

  const passwordHash = await bcrypt.hash(password, 12)
  const slug = organizationName.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      memberships: {
        create: {
          role: "owner",
          organization: {
            create: {
              name: organizationName.trim(),
              slug: `${slug}-${Date.now()}`,
            },
          },
        },
      },
    },
  })

  return NextResponse.json({ data: { id: user.id, email: user.email } }, { status: 201 })
}

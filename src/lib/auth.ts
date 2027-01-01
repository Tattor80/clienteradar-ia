import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { prisma } from "./prisma"
import bcrypt from "bcryptjs"
import crypto from "crypto"
import { z } from "zod"

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

const ssoSchema = z.object({
  email: z.string().email(),
  ts: z.string().regex(/^\d+$/),
  token: z.string().length(64),
})

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials)
        if (!parsed.success) return null

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          include: {
            memberships: {
              select: { organizationId: true },
              orderBy: { createdAt: "asc" },
              take: 1,
            },
          },
        })
        if (!user?.passwordHash) return null

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash)
        if (!valid) return null

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          organizationId: user.memberships[0]?.organizationId ?? null,
        }
      },
    }),
    Credentials({
      id: "sso",
      async authorize(credentials) {
        const parsed = ssoSchema.safeParse(credentials)
        if (!parsed.success) return null

        const { email, ts, token } = parsed.data

        // Replay protection: 5-minute window
        if (Math.abs(Date.now() - parseInt(ts)) > 5 * 60 * 1000) return null

        const key = process.env.REDNODOS_SSO_SECRET
        if (!key) return null

        const expected = crypto.createHmac("sha256", key).update(`${email}:${ts}`).digest("hex")
        if (!crypto.timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(expected, "hex"))) return null

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            memberships: {
              select: { organizationId: true },
              orderBy: { createdAt: "asc" },
              take: 1,
            },
          },
        })
        if (!user) return null

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          organizationId: user.memberships[0]?.organizationId ?? null,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session: newSession }) {
      if (user) {
        token.id = user.id
        // @ts-expect-error — custom field added in authorize
        token.organizationId = user.organizationId ?? null
      }

      // Org switcher: validate new org membership before updating token
      if (trigger === "update" && newSession?.organizationId) {
        const membership = await prisma.membership.findUnique({
          where: {
            userId_organizationId: {
              userId: token.id as string,
              organizationId: newSession.organizationId,
            },
          },
          select: { organizationId: true },
        })
        if (membership) token.organizationId = membership.organizationId
      }

      return token
    },
    session({ session, token }) {
      session.user.id = token.id as string
      session.user.organizationId = (token.organizationId as string | null) ?? null
      return session
    },
  },
})

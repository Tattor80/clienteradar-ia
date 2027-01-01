import { type NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { getOrg } from "@/lib/tenant"
import { prisma } from "@/lib/prisma"

async function urgentCount(organizationId: string) {
  return prisma.interaction.count({
    where: { organizationId, handledAt: null, analysis: { urgency: "high" } },
  })
}

export async function GET(req: NextRequest) {
  const session = await auth()
  const orgId = session?.user.organizationId
  const org = orgId ? await getOrg(session!.user.id, orgId) : null
  if (!org) return new Response("Unauthorized", { status: 401 })

  const encoder = new TextEncoder()
  let closed = false

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        if (!closed) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
        }
      }

      // Send immediately on connect
      send({ urgentCount: await urgentCount(org.id) })

      const interval = setInterval(async () => {
        send({ urgentCount: await urgentCount(org.id) })
      }, 30_000)

      req.signal.addEventListener("abort", () => {
        closed = true
        clearInterval(interval)
        controller.close()
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}

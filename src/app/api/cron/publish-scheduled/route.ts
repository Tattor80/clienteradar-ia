import { NextRequest, NextResponse } from "next/server"
import { safeSecretEqual } from "@/lib/request-security"
import { publishDuePublications } from "@/services/publication.service"

async function run(req: NextRequest) {
  if (!safeSecretEqual(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const result = await publishDuePublications()
  return NextResponse.json({ data: result })
}

export async function GET(req: NextRequest) {
  return run(req)
}

export async function POST(req: NextRequest) {
  return run(req)
}

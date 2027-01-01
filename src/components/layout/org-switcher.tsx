"use client"

import { useEffect, useState, useTransition } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChevronDown, Check, Loader2, Building2 } from "lucide-react"

interface OrgOption {
  id:     string
  name:   string
  sector: string | null
  role:   string
}

export function OrgSwitcher() {
  const { data: session, update } = useSession()
  const router = useRouter()
  const [orgs, setOrgs] = useState<OrgOption[]>([])
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    fetch("/api/organizations")
      .then((r) => r.json())
      .then(({ data }) => setOrgs(data ?? []))
      .catch(() => null)
  }, [])

  if (orgs.length <= 1) return null

  const activeId = session?.user?.organizationId
  const activeOrg = orgs.find((o) => o.id === activeId)

  async function switchOrg(orgId: string) {
    if (orgId === activeId) return
    startTransition(async () => {
      await update({ organizationId: orgId })
      router.refresh()
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm hover:bg-zinc-100 transition-colors">
        <Building2 className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
        <span className="max-w-[120px] truncate font-medium text-zinc-700">
          {activeOrg?.name ?? "Seleccionar org"}
        </span>
        {isPending
          ? <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
          : <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        }
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel className="text-xs text-zinc-400 font-normal">Organizaciones</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {orgs.map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => switchOrg(org.id)}
            className="flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-sm">{org.name}</p>
              {org.sector && <p className="text-xs text-zinc-400 truncate capitalize">{org.sector}</p>}
            </div>
            {org.id === activeId && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

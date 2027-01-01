import Link from "next/link"
import { CheckCircle2, Circle, Users, Rss, MessageSquare, Sparkles, TrendingUp } from "lucide-react"

interface Step {
  id:       string
  label:    string
  description: string
  href:     string
  icon:     React.ElementType
  done:     boolean
}

interface Props {
  counts: {
    contacts:     number
    publications: number
    interactions: number
    analyzed:     number
    opportunities: number
  }
}

export function OnboardingChecklist({ counts }: Props) {
  const steps: Step[] = [
    {
      id:          "contact",
      label:       "Crea tu primer contacto",
      description: "Importa o crea el primer lead para empezar a rastrear.",
      href:        "/contacts",
      icon:        Users,
      done:        counts.contacts > 0,
    },
    {
      id:          "publication",
      label:       "Crea una publicación",
      description: "Registra el contenido que publicas en redes sociales.",
      href:        "/publications",
      icon:        Rss,
      done:        counts.publications > 0,
    },
    {
      id:          "interaction",
      label:       "Registra una interacción",
      description: "Anota un mensaje, comentario o DM recibido.",
      href:        "/interactions",
      icon:        MessageSquare,
      done:        counts.interactions > 0,
    },
    {
      id:          "analyze",
      label:       "Analiza un mensaje con IA",
      description: "Clasifica la intención y señal de compra automáticamente.",
      href:        "/inbox",
      icon:        Sparkles,
      done:        counts.analyzed > 0,
    },
    {
      id:          "opportunity",
      label:       "Crea tu primera oportunidad",
      description: "Convierte un mensaje en una oportunidad comercial.",
      href:        "/opportunities",
      icon:        TrendingUp,
      done:        counts.opportunities > 0,
    },
  ]

  const completedCount = steps.filter((s) => s.done).length
  const allDone = completedCount === steps.length

  if (allDone) return null

  return (
    <div className="rounded-lg border bg-gradient-to-br from-indigo-50 to-white p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-zinc-900">Primeros pasos</h3>
          <p className="text-sm text-zinc-500">{completedCount} de {steps.length} completados</p>
        </div>
        <div className="flex gap-1">
          {steps.map((s) => (
            <div
              key={s.id}
              className={`h-1.5 w-6 rounded-full transition-colors ${s.done ? "bg-indigo-500" : "bg-zinc-200"}`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {steps.map((step) => (
          <Link
            key={step.id}
            href={step.href}
            className={`flex items-start gap-3 rounded-lg p-3 transition-colors ${
              step.done
                ? "opacity-60 cursor-default pointer-events-none"
                : "hover:bg-white hover:shadow-sm cursor-pointer"
            }`}
          >
            {step.done
              ? <CheckCircle2 className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
              : <Circle className="h-5 w-5 text-zinc-300 shrink-0 mt-0.5" />
            }
            <div>
              <p className={`text-sm font-medium ${step.done ? "line-through text-zinc-400" : "text-zinc-700"}`}>
                {step.label}
              </p>
              {!step.done && (
                <p className="text-xs text-zinc-500 mt-0.5">{step.description}</p>
              )}
            </div>
            {!step.done && (
              <step.icon className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5 ml-auto" />
            )}
          </Link>
        ))}
      </div>
    </div>
  )
}

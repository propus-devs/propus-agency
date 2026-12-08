import { LockIcon, FileLockIcon, UserCheckIcon, PaletteIcon, ScrollTextIcon } from "lucide-react"
import type { Lang } from "@/lib/i18n/idiomas"

const iconos = [LockIcon, FileLockIcon, UserCheckIcon, PaletteIcon, ScrollTextIcon]

interface Razon {
  title: string
  description: string
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  razones: [Razon, Razon, Razon, Razon, Razon]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Por qué confiar en nosotros",
    titulo: ["Hecho para empresas que ", "no pueden fallar"],
    razones: [
      {
        title: "Tus datos siempre aislados y privados",
        description: "Cada empresa ve solo sus datos.",
      },
      {
        title: "Archivos privados",
        description: "Tus archivos no tienen dirección pública: solo se abren con la sesión iniciada.",
      },
      {
        title: "Tú tienes la última palabra",
        description: "La IA propone los datos y avisa de las incidencias; aprobar es cosa tuya.",
      },
      {
        title: "Personalización de marca",
        description: "El logo de tu empresa en la aplicación y en los PDF.",
      },
      {
        title: "Historial por documento",
        description: "Cada documento guarda su historial y las versiones anteriores.",
      },
    ],
  },
  en: {
    etiqueta: "Why trust us",
    titulo: ["Built for companies that ", "can't afford to fail"],
    razones: [
      {
        title: "Your data, always isolated and private",
        description: "Each company only sees its own data.",
      },
      {
        title: "Private files",
        description: "Your files have no public address: they only open when you're signed in.",
      },
      {
        title: "You have the final say",
        description: "The AI suggests the data and flags issues; approving is up to you.",
      },
      {
        title: "Brand customization",
        description: "Your company logo in the app and on the PDFs.",
      },
      {
        title: "History for every document",
        description: "Each document keeps its history and earlier versions.",
      },
    ],
  },
}

export default function FacturiaTrust({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-facturia/30 bg-facturia/10 px-4 py-1.5 text-xs font-semibold text-facturia">
            {t.etiqueta}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {t.titulo[0]}
            <span className="bg-linear-to-r from-facturia to-facturia-dark bg-clip-text text-transparent">
              {t.titulo[1]}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap justify-center gap-4">
          {t.razones.map((r, i) => {
            const Icon = iconos[i]
            return (
              <div
                key={i}
                className="w-full rounded-2xl sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)] border border-white/8 bg-facturia-card/60 p-6 backdrop-blur-sm transition-colors hover:border-facturia/40"
              >
                <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-facturia/12">
                  <Icon className="size-5 text-facturia" />
                </div>
                <h3 className="mb-2 text-base font-semibold text-facturia-fg">{r.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">{r.description}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

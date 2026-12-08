import { UploadCloudIcon, ScanLineIcon, UserCheckIcon, FolderTreeIcon, BarChart3Icon } from "lucide-react"
import type { Lang } from "@/lib/i18n/idiomas"

const iconos = [UploadCloudIcon, ScanLineIcon, UserCheckIcon, FolderTreeIcon, BarChart3Icon]

interface Paso {
  title: string
  description: string
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  subtitulo: string
  pasos: [Paso, Paso, Paso, Paso, Paso]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Cómo funciona",
    titulo: ["Un flujo ", "sin fricción"],
    subtitulo:
      "La IA hace el trabajo de teclear; tú decides qué se aprueba.",
    pasos: [
      {
        title: "Subes o haces foto",
        description: "Arrastra tus archivos desde el ordenador o usa «Hacer foto» en el móvil.",
      },
      {
        title: "La IA lee y comprueba",
        description: "Extrae los datos y avisa si algo no cuadra o está duplicado.",
      },
      {
        title: "Revisas y apruebas",
        description: "Con el original al lado, corriges lo que haga falta y das el visto bueno.",
      },
      {
        title: "Se archiva solo",
        description: "Compras o ventas, año, trimestre, empresa y tipo.",
      },
      {
        title: "Analizas y exportas",
        description: "Métricas por periodo y exportación a Excel, CSV o PDF.",
      },
    ],
  },
  en: {
    etiqueta: "How it works",
    titulo: ["A ", "frictionless flow"],
    subtitulo:
      "The AI does the typing; you decide what gets approved.",
    pasos: [
      {
        title: "Upload or take a photo",
        description: "Drag in files from your computer or take a photo with your phone.",
      },
      {
        title: "The AI reads and checks",
        description: "It extracts the data and warns you if something doesn't add up or is a duplicate.",
      },
      {
        title: "You review and approve",
        description: "With the original alongside, fix whatever is needed and give the go-ahead.",
      },
      {
        title: "It files itself",
        description: "Purchases or sales, year, quarter, company and type.",
      },
      {
        title: "Analyse and export",
        description: "Metrics by period and export to Excel, CSV or PDF.",
      },
    ],
  },
}

export default function FacturiaFlow({ lang = "es" }: { lang?: Lang }) {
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
          <p className="mt-4 text-muted-foreground">{t.subtitulo}</p>
        </div>

        <div className="relative">
          {/* Línea conectora horizontal en desktop */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-7 hidden h-px bg-linear-to-r from-transparent via-facturia/30 to-transparent lg:block"
            aria-hidden
          />
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {t.pasos.map((step, i) => {
              const Icon = iconos[i]
              const number = String(i + 1).padStart(2, "0")
              return (
                <div key={number} className="relative flex flex-col items-center text-center">
                  <div className="relative z-10 mb-4 flex size-14 items-center justify-center rounded-2xl border border-facturia/30 bg-facturia-card shadow-lg shadow-facturia/10">
                    <Icon className="size-6 text-facturia" />
                    <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-linear-to-br from-facturia to-facturia-dark text-[10px] font-bold text-white">
                      {number}
                    </span>
                  </div>
                  <h3 className="mb-2 text-sm font-semibold text-facturia-fg">{step.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-400">{step.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

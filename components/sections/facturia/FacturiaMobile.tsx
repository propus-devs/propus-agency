import { SmartphoneIcon } from "lucide-react"
import MarcoTelefono from "@/components/sections/facturia/MarcoTelefono"
import type { Lang } from "@/lib/i18n/idiomas"

interface Captura {
  pie: string
  alt: string
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  subtitulo: string
  capturas: [Captura, Captura, Captura]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "En el móvil",
    titulo: ["Del móvil a ", "tu contabilidad"],
    subtitulo:
      "Haz una foto del ticket o de la factura en cuanto lo tengas en la mano. Puedes instalar FacturIA en el móvil como acceso directo.",
    capturas: [
      {
        pie: "Tu resumen en el bolsillo",
        alt: "Inicio de FacturIA en el móvil, con los documentos por revisar, los ingresos y los gastos del mes",
      },
      {
        pie: "Haz una foto y súbela",
        alt: "Pantalla de subida en el móvil, con el botón «Hacer foto»",
      },
      {
        pie: "Revisa y aprueba desde el móvil",
        alt: "Revisión de una factura en el móvil: aviso de que el total no cuadra y botones para aprobar o rechazar",
      },
    ],
  },
  en: {
    etiqueta: "On your phone",
    titulo: ["From your phone to ", "your books"],
    subtitulo:
      "Take a photo of the receipt or invoice as soon as you have it in your hand. You can add FacturIA to your phone's home screen as a shortcut.",
    capturas: [
      {
        pie: "Your summary in your pocket",
        alt: "FacturIA home screen on a phone, with documents to review and the month's income and expenses (screen in Spanish)",
      },
      {
        pie: "Take a photo and upload it",
        alt: "Upload screen on a phone, with the button to take a photo (screen in Spanish)",
      },
      {
        pie: "Review and approve from your phone",
        alt: "Invoice review on a phone: a warning that the total doesn't add up, and buttons to approve or reject (screen in Spanish)",
      },
    ],
  },
}

// Las imágenes no dependen del idioma, solo su texto.
const SRC = [
  "/img/facturia/movil-inicio.png",
  "/img/facturia/movil-subir.png",
  "/img/facturia/movil-revision.png",
]

export default function FacturiaMobile({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-facturia/30 bg-facturia/10 px-4 py-1.5 text-xs font-semibold text-facturia">
            <SmartphoneIcon className="size-3.5" />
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

        <div className="flex flex-col items-center gap-10 sm:flex-row sm:items-start sm:justify-center sm:gap-6 lg:gap-12">
          {t.capturas.map((c, i) => (
            <figure key={SRC[i]} className="w-full max-w-64">
              <MarcoTelefono src={SRC[i]} alt={c.alt} sizes="16rem" />
              <figcaption className="mt-4 text-center text-sm font-medium text-facturia-fg">
                {c.pie}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

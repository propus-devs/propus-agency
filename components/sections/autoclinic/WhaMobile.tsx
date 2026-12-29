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

/* No hay aplicación nativa: es el panel en el navegador, que se puede añadir a
   la pantalla de inicio. No decir «app de la tienda». */
const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "En el móvil",
    titulo: ["La consulta también ", "cabe en el bolsillo"],
    subtitulo:
      "Sin descargar nada de ninguna tienda: se abre en el navegador y se puede añadir a la pantalla de inicio, como una app más.",
    capturas: [
      {
        pie: "Lo que requiere tu atención, de un vistazo",
        alt: "Panel de AutoClinic en el móvil, con los avisos pendientes y la agenda de hoy",
      },
      {
        pie: "El WhatsApp de la clínica, contigo",
        alt: "Conversación de WhatsApp en el móvil, con las respuestas del agente y el cuadro para escribir",
      },
      {
        pie: "El mapa del pie, entre paciente y paciente",
        alt: "Mapa del pie en el móvil, con una lesión marcada en la vista plantar",
      },
    ],
  },
  en: {
    etiqueta: "On your phone",
    titulo: ["Your practice also ", "fits in your pocket"],
    subtitulo:
      "Nothing to download from a store: it opens in the browser and can be added to your home screen, like any other app.",
    capturas: [
      {
        pie: "What needs your attention, at a glance",
        alt: "AutoClinic dashboard on a phone, with pending notices and today's schedule (screen in Spanish)",
      },
      {
        pie: "The clinic's WhatsApp, with you",
        alt: "WhatsApp conversation on a phone, with the agent's replies and the box to write (screen in Spanish)",
      },
      {
        pie: "The foot map, between patients",
        alt: "Foot map on a phone, with a lesion marked on the plantar view (screen in Spanish)",
      },
    ],
  },
}

// Las imágenes no dependen del idioma, solo su texto.
const SRC = [
  "/img/autoclinic/movil-panel-claro.png",
  "/img/autoclinic/movil-chats-claro.png",
  "/img/autoclinic/movil-lesiones-claro.png",
]

export default function WhaMobile({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section id="movil" className="scroll-mt-24 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-wha-teal/30 bg-wha-teal/10 px-4 py-1.5 text-xs font-semibold text-wha-teal">
            <SmartphoneIcon className="size-3.5" />
            {t.etiqueta}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-wha-fg md:text-4xl">
            {t.titulo[0]}
            <span className="bg-linear-to-r from-wha-teal to-wha bg-clip-text text-transparent">
              {t.titulo[1]}
            </span>
          </h2>
          <p className="mt-4 text-wha-muted">{t.subtitulo}</p>
        </div>

        <div className="flex flex-col items-center gap-10 sm:flex-row sm:items-start sm:justify-center sm:gap-6 lg:gap-12">
          {t.capturas.map((c, i) => (
            <figure key={SRC[i]} className="w-full max-w-64">
              <MarcoTelefono src={SRC[i]} alt={c.alt} sizes="16rem" className="bg-wha-card" />
              <figcaption className="mt-4 text-center text-sm font-medium text-wha-fg">
                {c.pie}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

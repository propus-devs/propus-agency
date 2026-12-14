import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRightIcon } from "lucide-react"
import RuralPropHeading from "@/components/sections/ruralprop/RuralPropHeading"
import type { Lang } from "@/lib/i18n/idiomas"

interface Textos {
  etiqueta: string
  titulo: ReactNode
  acuifero: { place: string; description: string }
  tranquilo: { place: string; description: string }
  panchos: { place: string; description: string }
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Casos reales",
    titulo: (
      <>
        Ya funciona en <em>alojamientos reales</em>
      </>
    ),
    acuifero: {
      place: "Lagunas de Ruidera",
      description:
        "Seis cabañas con reserva directa, panel con calendario y blog que gestiona el propio propietario. Las peticiones de reserva le llegan directamente y las gestiona él.",
    },
    tranquilo: {
      place: "Alcalá del Júcar",
      description:
        "Casa cueva con calendario con precio por noche, pago online con Stripe, sincronización con Booking por iCal (con paso a Channel Manager próximamente) y registro de viajeros para SES Hospedajes.",
    },
    panchos: {
      place: "Lagunas de Ruidera",
      description:
        "Nueve apartamentos con terraza a 400 metros de la Laguna del Rey, con calendario de disponibilidad y petición de reserva en la propia web, en español e inglés. Cada petición le llega al propietario, que la revisa y la confirma por escrito.",
    },
  },
  en: {
    etiqueta: "Real cases",
    titulo: (
      <>
        Already working in <em>real accommodations</em>
      </>
    ),
    acuifero: {
      place: "Lagunas de Ruidera",
      description:
        "Six cabins with direct booking, a panel with a calendar and a blog managed by the owner. Booking requests reach the owner directly, who handles them.",
    },
    tranquilo: {
      place: "Alcalá del Júcar",
      description:
        "A cave house with a calendar with a price per night, online payment with Stripe, synchronization with Booking via iCal (with a move to Channel Manager coming soon) and guest registration for SES Hospedajes.",
    },
    panchos: {
      place: "Lagunas de Ruidera",
      description:
        "Nine apartments with a terrace 400 meters from the Laguna del Rey, with an availability calendar and booking requests on the website itself, in Spanish and English. Each request reaches the owner, who reviews it and confirms it in writing.",
    },
  },
}

/** Cada cliente va en una "postal" de papel crema, ligeramente girada en pantallas anchas. */
export default function RuralPropClients({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  // Un cliente aún sin web publicada se nombra sin `url` ni `domain` y, si hace
  // falta, con un `status` (sello inclinado, p. ej. «En desarrollo»).
  // Sin datos personales de propietarios.
  const clients = [
    {
      name: "Cabañas El Acuífero",
      place: t.acuifero.place,
      description: t.acuifero.description,
      url: "https://elacuifero.es",
      domain: "elacuifero.es",
      status: null,
      giro: "md:-rotate-1",
    },
    {
      name: "Pepe el Tranquilo",
      place: t.tranquilo.place,
      description: t.tranquilo.description,
      url: "https://pepeltranquilo.es",
      domain: "pepeltranquilo.es",
      status: null,
      giro: "md:rotate-1",
    },
    {
      name: "Apartamentos Los Panchos",
      place: t.panchos.place,
      description: t.panchos.description,
      url: "https://ruiderarural.com",
      domain: "ruiderarural.com",
      status: null,
      giro: "md:-rotate-1",
    },
  ]

  return (
    <section className="px-4 py-20 md:py-28">
      <div className="mx-auto max-w-6xl">
        <RuralPropHeading eyebrow={t.etiqueta}>{t.titulo}</RuralPropHeading>

        {/* Dos columnas en tablet y tres en escritorio; la fila incompleta queda centrada. */}
        <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-8 md:gap-10">
          {clients.map((client) => (
            <div
              key={client.name}
              className={`relative flex w-full flex-col gap-4 rounded-sm md:w-[calc(50%-1.25rem)] lg:w-[calc((100%-5rem)/3)] bg-rural-paper p-7 text-rural-ink shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)] transition-transform duration-300 ease-out md:hover:rotate-0 motion-reduce:transition-none ${client.giro}`}
            >
              {/* Borde de postal: filete interior discontinuo */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-2 rounded-[1px] border border-dashed border-rural-ink/20"
              />

              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display-serif text-3xl font-normal leading-tight">
                    {client.name}
                  </h3>
                  <p className="mt-1 text-sm font-medium tracking-wide text-rural-ink/65">
                    {client.place}
                  </p>
                </div>
                {client.status && (
                  <span className="shrink-0 -rotate-6 rounded-sm border-2 border-rural-clay/80 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-[#9c4a26]">
                    {client.status}
                  </span>
                )}
              </div>

              <p className="relative text-sm leading-relaxed text-rural-ink/80">
                {client.description}
              </p>

              {client.url && (
                <Link
                  href={client.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#9c4a26] underline-offset-4 transition-colors hover:text-rural-ink hover:underline"
                >
                  {client.domain}
                  <ArrowUpRightIcon className="size-4" />
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

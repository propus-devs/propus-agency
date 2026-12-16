import Link from "next/link"
import { TiltCtaButton } from "@/components/ui/tilt-cta-button"
import { ArrowRightIcon, Mail, Phone } from "lucide-react"
import FondoBurbujas from "@/components/ui/fondo-burbujas"
import { contact } from "@/lib/site"
import { ruta, type Lang } from "@/lib/i18n/idiomas"

interface Textos {
  titulo: [string, string]
  descripcion: string
  boton: string
  nota: string
}

const textos: Record<Lang, Textos> = {
  es: {
    titulo: ["¿Listo para mejorar ", "tu negocio?"],
    descripcion:
      "Reserva una llamada gratuita de 15 minutos, cuéntanos cómo es tu día a día y vemos cómo quitarte trabajo para que te centres en tus clientes.",
    boton: "Agendar llamada",
    nota: "Te atenderemos sin compromiso alguno. De emprendedores a emprendedores.",
  },
  en: {
    titulo: ["Ready to improve ", "your business?"],
    descripcion:
      "Book a free 15-minute call, tell us what your day looks like and we'll see how to take work off your plate so you can focus on your customers.",
    boton: "Book a call",
    nota: "No strings attached. From entrepreneurs to entrepreneurs.",
  },
}

export default function CTABanner({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section id="contacto" className="overflow-x-clip pt-20 pb-32 md:pt-28 md:pb-48">
      <div className="max-w-6xl mx-auto px-4">
        {/* Isla oscura: sobre la portada clara, el cierre es la tarjeta de
            contraste (con su neón de marca), rodeada de burbujas. El margen
            lateral les deja sitio. */}
        <div className="isla-oscura relative px-6 py-16 text-center sm:mx-12 sm:px-12 md:py-20 lg:py-28">
          <FondoBurbujas />

          {/* El bloque de texto no captura el cursor, para que las burbujas que
              quedan debajo respondan al hover; sus enlaces sí. */}
          <div className="pointer-events-none relative [&_a]:pointer-events-auto">
            <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {t.titulo[0]}
              <span className="bg-linear-to-r from-brand-spring to-brand-teal bg-clip-text text-transparent">
                {t.titulo[1]}
              </span>
            </h2>
            <p className="mt-4 text-neutral-300 max-w-xl mx-auto">{t.descripcion}</p>

            <div className="mt-10 flex justify-center">
              {/* `flat` = modo seguro, como el resto de CTA con fondo en degradado. */}
              <TiltCtaButton
                flat
                className="bg-linear-to-r from-brand-emerald to-brand-green hover:from-brand-teal hover:to-brand-spring text-background gap-2 h-11 px-8 font-semibold text-base"
                asChild
              >
                <Link href={ruta("reservar", lang)}>
                  {t.boton}
                  <ArrowRightIcon className="size-4" />
                </Link>
              </TiltCtaButton>
            </div>

            <p className="mt-4 text-xs text-neutral-300">{t.nota}</p>

            <address className="mt-8 flex not-italic flex-col items-center justify-center gap-3 text-sm text-neutral-300 sm:flex-row sm:gap-8">
              <a
                href={contact.phoneHref}
                className="inline-flex items-center gap-2 transition-colors duration-300 hover:text-white"
              >
                <Phone className="size-4 text-brand-spring" />
                {contact.phoneDisplay}
              </a>
              <a
                href={contact.emailHref}
                className="inline-flex items-center gap-2 transition-colors duration-300 hover:text-white"
              >
                <Mail className="size-4 text-brand-spring" />
                {contact.email}
              </a>
            </address>
          </div>
        </div>
      </div>
    </section>
  )
}

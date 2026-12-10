import Link from "next/link"
import Image from "next/image"
import { ArrowRightIcon, ExternalLinkIcon, ScanLineIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TiltCtaButton } from "@/components/ui/tilt-cta-button"
import VideoTelefono from "@/components/sections/facturia/VideoTelefono"
import type { Lang } from "@/lib/i18n/idiomas"

interface Textos {
  pastilla: string
  /** Primera línea y, tras el salto, la que va en degradado */
  titulo: [string, string]
  descripcion: string
  demo: string
  funcionalidades: string
  video: {
    descripcion: string
    reproducir: string
    pausar: string
  }
  entrar: string
}

const textos: Record<Lang, Textos> = {
  es: {
    pastilla: "Gestión inteligente de facturas",
    titulo: ["Tus facturas,", "sin teclear."],
    descripcion:
      "Sube el documento o hazle una foto: la IA lo lee y lo comprueba, tú lo revisas y apruebas, y queda archivado, medido y listo para exportar. Y desde la misma aplicación emites tus facturas y presupuestos.",
    demo: "Solicita una demo",
    funcionalidades: "Ver funcionalidades",
    entrar: "¿Ya la usas? Entra en facturia.xyz",
    video: {
      descripcion: "Vídeo de FacturIA en el móvil: del resumen del mes a la revisión y aprobación de una factura",
      reproducir: "Reproducir el vídeo",
      pausar: "Pausar el vídeo",
    },
  },
  en: {
    pastilla: "Smart invoice management",
    titulo: ["Your invoices,", "no typing."],
    descripcion:
      "Upload the document or take a photo: the AI reads and checks it, you review and approve it, and it ends up filed, measured and ready to export. And you issue your invoices and quotes from the same app.",
    demo: "Request a demo",
    funcionalidades: "See features",
    entrar: "Already a user? Sign in at facturia.xyz",
    video: {
      descripcion: "FacturIA on a phone: from the month's summary to reviewing and approving an invoice (app in Spanish)",
      reproducir: "Play the video",
      pausar: "Pause the video",
    },
  },
}

export default function FacturiaHero({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section className="relative overflow-hidden pt-32 pb-20 md:pt-44 md:pb-28">
      {/* Glows de fondo en cian */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute left-1/4 top-0 size-128 -translate-x-1/2 rounded-full bg-facturia/10 blur-[140px]" />
        <div className="absolute right-0 top-1/3 size-96 rounded-full bg-facturia-dark/15 blur-[120px]" />
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          {/* Columna texto */}
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="mb-6 flex items-center gap-3">
              {/* El icono trae mucho margen: se amplía dentro del recuadro. */}
              <span className="size-14 shrink-0 overflow-hidden rounded-2xl border border-facturia/30 shadow-lg shadow-facturia/20">
                <Image
                  src="/img/facturia/icono.png"
                  alt=""
                  width={112}
                  height={112}
                  className="size-full scale-150 object-cover"
                />
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-facturia/30 bg-facturia/10 px-4 py-1.5 text-xs font-semibold text-facturia">
                <ScanLineIcon className="size-3.5" />
                {t.pastilla}
              </span>
            </div>

            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl lg:text-6xl">
              {t.titulo[0]}
              <br />{" "}
              <span className="bg-linear-to-r from-facturia to-facturia-dark bg-clip-text text-transparent">
                {t.titulo[1]}
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              {t.descripcion}
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              {/* `flat` = modo seguro. Todos los CTA con fondo en degradado van
                  así: son los que se quedaban invisibles. */}
              <TiltCtaButton
                tone="facturia"
                flat
                size="lg"
                className="h-11 gap-2 bg-linear-to-r from-facturia to-facturia-dark px-7 font-semibold text-white hover:opacity-90 [&_svg]:transition-transform hover:[&_svg]:translate-x-1"
                asChild
              >
                <Link href="#demo">
                  {t.demo}
                  <ArrowRightIcon className="size-4" />
                </Link>
              </TiltCtaButton>
              <Button variant="outline" size="lg" className="h-11 px-7" asChild>
                <Link href="#funcionalidades">{t.funcionalidades}</Link>
              </Button>
            </div>

            <a
              href="https://facturia.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-sm text-facturia underline-offset-4 hover:underline"
            >
              {t.entrar}
              <ExternalLinkIcon className="size-3.5" />
            </a>
          </div>

          {/* Columna del vídeo: FacturIA funcionando en el móvil */}
          <VideoTelefono
            src="/video/facturia-flujo-movil-web.mp4"
            poster="/img/facturia/video-movil-portada.jpg"
            descripcion={t.video.descripcion}
            etiquetas={t.video}
            className="mx-auto w-full max-w-64 lg:max-w-72"
          />
        </div>
      </div>
    </section>
  )
}

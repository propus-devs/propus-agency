import {
  ShieldCheckIcon,
  KeyRoundIcon,
  EyeIcon,
  LockIcon,
  FileLock2Icon,
  Building2Icon,
  BotOffIcon,
} from "lucide-react"
import type { Lang } from "@/lib/i18n/idiomas"

interface Punto {
  title: string
  body: string
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  subtitulo: string
  puntos: [Punto, Punto, Punto, Punto, Punto, Punto]
}

const iconos = [BotOffIcon, FileLock2Icon, EyeIcon, KeyRoundIcon, LockIcon, Building2Icon]

/* Solo hechos comprobables en el producto. No afirmar «cumple el RGPD» ni
   hablar de copias de seguridad sin verificarlas en producción. */
const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Seguridad y privacidad",
    titulo: ["Datos de salud, ", "tratados como tales"],
    subtitulo:
      "La historia clínica no es un campo más de la agenda. Así se protege dentro del programa.",
    puntos: [
      {
        title: "El agente no ve la historia clínica",
        body: "Gestiona citas y consultas. No tiene acceso a notas, lesiones, anamnesis, consentimientos ni facturas.",
      },
      {
        title: "Lo firmado no se reescribe",
        body: "Una nota clínica firmada no admite cambios ni borrado: solo se le añade una adenda.",
      },
      {
        title: "Queda quién abrió cada ficha",
        body: "No solo se registran los cambios: también quién consultó la historia de cada paciente.",
      },
      {
        title: "Verificación en dos pasos",
        body: "Con cualquier aplicación de códigos, como Google Authenticator, y bloqueo tras varios intentos fallidos.",
      },
      {
        title: "Fotos y firmas en privado",
        body: "Se guardan en un almacén cerrado y solo se abren con enlaces que caducan a los pocos minutos.",
      },
      {
        title: "Cada clínica, sus datos",
        body: "Los datos de una clínica no se mezclan ni se ven desde otra.",
      },
    ],
  },
  en: {
    etiqueta: "Security and privacy",
    titulo: ["Health data, ", "treated as such"],
    subtitulo:
      "A clinical record isn't just another calendar field. This is how it's protected inside the software.",
    puntos: [
      {
        title: "The agent can't see clinical records",
        body: "It handles appointments and questions. It has no access to notes, lesions, intake forms, consents or invoices.",
      },
      {
        title: "Signed means signed",
        body: "A signed clinical note can't be changed or deleted: you can only add an addendum.",
      },
      {
        title: "You know who opened each record",
        body: "Not only changes are logged: so is who viewed each patient's history.",
      },
      {
        title: "Two-step verification",
        body: "With any code app, such as Google Authenticator, plus a lock after several failed attempts.",
      },
      {
        title: "Photos and signatures kept private",
        body: "They're held in closed storage and only open through links that expire within minutes.",
      },
      {
        title: "Each clinic, its own data",
        body: "One clinic's data is never mixed with or visible from another.",
      },
    ],
  },
}

export default function WhaSecurity({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section id="seguridad" className="scroll-mt-24 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-wha-teal/30 bg-wha-teal/10 px-4 py-1.5 text-xs font-semibold text-wha-teal">
            <ShieldCheckIcon className="size-3.5" />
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.puntos.map((p, i) => {
            const Icon = iconos[i]
            return (
              <div
                key={p.title}
                className="flex flex-col gap-3 rounded-2xl border border-white/8 bg-wha-card/60 p-6 backdrop-blur-sm"
              >
                <div className="flex size-11 items-center justify-center rounded-xl bg-wha-teal/12">
                  <Icon className="size-5 text-wha-teal" />
                </div>
                <h3 className="text-base font-semibold text-wha-fg">{p.title}</h3>
                <p className="text-sm leading-relaxed text-wha-muted">{p.body}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

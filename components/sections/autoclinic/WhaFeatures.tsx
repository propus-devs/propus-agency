import {
  InfoIcon,
  CalendarPlusIcon,
  CalendarMinusIcon,
  ZapIcon,
  BellRingIcon,
  LanguagesIcon,
} from "lucide-react"
import type { Lang } from "@/lib/i18n/idiomas"

const iconos = [InfoIcon, CalendarPlusIcon, CalendarMinusIcon, ZapIcon, BellRingIcon, LanguagesIcon]

interface Funcion {
  title: string
  points: [string, string, string]
  /* Aún no existe en el producto: lleva la etiqueta y no se presenta como algo que ya funciona.
     Cuando se active, se quita la marca y se reescribe en presente. */
  proximamente?: boolean
}

interface Textos {
  etiqueta: string
  proximamente: string
  titulo: [string, string]
  subtitulo: string
  funciones: [Funcion, Funcion, Funcion, Funcion, Funcion, Funcion]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Funcionalidades",
    proximamente: "Próximamente",
    titulo:["Todo lo que hace el agente ", "sin descanso"],
    subtitulo:
      "Desde la primera pregunta hasta el recordatorio final, el agente gestiona el ciclo completo.",
    funciones: [
      {
        title: "Información completa de la clínica",
        points: [
          "Responde preguntas sobre servicios, tratamientos y precios.",
          "Presenta a cada profesional con su especialidad y disponibilidad.",
          "Facilita horarios, ubicación y cualquier FAQ definida por la clínica.",
        ],
      },
      {
        title: "Agenda citas las 24 horas",
        points: [
          "El paciente elige servicio, profesional y franja horaria.",
          "La clínica valida la cita y el paciente recibe la confirmación por WhatsApp.",
          "Disponible fuera de horario, fines de semana y festivos.",
        ],
      },
      {
        title: "Gestión de cancelaciones",
        points: [
          "El paciente cancela sin necesidad de llamar ni esperar.",
          "El hueco queda libre en el sistema de forma inmediata.",
          "La clínica recibe aviso para poder reaccionar a tiempo.",
        ],
      },
      {
        title: "Huecos de última hora",
        points: [
          "Si se cancela una cita con menos de 24 horas, se avisa por correo a pacientes que podrían ocuparla.",
          "Se queda el hueco el primero que responde, sin que la clínica tenga que llamar.",
          "Menos tiempo muerto imprevisto en la agenda.",
        ],
        proximamente: true,
      },
      {
        title: "Recordatorios automáticos",
        points: [
          "Aviso 24 horas antes para que el paciente no olvide su cita.",
          "El paciente confirma o cancela desde el propio recordatorio.",
          "Ayuda a reducir las ausencias por olvido.",
        ],
      },
      {
        title: "Multilingüístico",
        points: [
          "Detecta automáticamente el idioma del mensaje entrante.",
          "Responde íntegramente en ese idioma sin configuración.",
          "Ideal para clínicas con pacientes internacionales o turistas.",
        ],
      },
    ],
  },
  en: {
    etiqueta: "Features",
    proximamente: "Coming soon",
    titulo:["Everything the agent does ", "non-stop"],
    subtitulo:
      "From the first question to the final reminder, the agent handles the whole cycle.",
    funciones: [
      {
        title: "Complete clinic information",
        points: [
          "Answers questions about services, treatments and prices.",
          "Introduces each professional with their specialty and availability.",
          "Provides opening hours, location and any FAQ defined by the clinic.",
        ],
      },
      {
        title: "Books appointments 24 hours a day",
        points: [
          "The patient chooses the service, the professional and the time slot.",
          "The clinic approves the appointment and the patient gets the confirmation on WhatsApp.",
          "Available outside opening hours, on weekends and on public holidays.",
        ],
      },
      {
        title: "Cancellation management",
        points: [
          "The patient cancels without having to call or wait.",
          "The slot is freed in the system immediately.",
          "The clinic is notified so it can react in time.",
        ],
      },
      {
        title: "Last-minute slots",
        points: [
          "If an appointment is cancelled less than 24 hours ahead, patients who could take it are notified by email.",
          "The first one to reply gets the slot, without the clinic having to call anyone.",
          "Less unexpected downtime in the schedule.",
        ],
        proximamente: true,
      },
      {
        title: "Automatic reminders",
        points: [
          "A notice 24 hours before so the patient doesn't forget their appointment.",
          "The patient confirms or cancels straight from the reminder.",
          "Helps cut down no-shows caused by forgetting.",
        ],
      },
      {
        title: "Multilingual",
        points: [
          "Automatically detects the language of the incoming message.",
          "Replies entirely in that language with no configuration.",
          "Ideal for clinics with international patients or tourists.",
        ],
      },
    ],
  },
}

export default function WhaFeatures({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section id="funcionalidades" className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-wha/30 bg-wha/10 px-4 py-1.5 text-xs font-semibold text-wha">
            {t.etiqueta}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-wha-fg md:text-4xl">
            {t.titulo[0]}
            <span className="bg-linear-to-r from-wha via-wha-alt to-wha-teal bg-clip-text text-transparent">
              {t.titulo[1]}
            </span>
          </h2>
          <p className="mt-4 text-wha-muted">{t.subtitulo}</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {t.funciones.map((f, i) => {
            const Icon = iconos[i]
            return (
              <div
                key={i}
                className="flex flex-col gap-4 rounded-2xl border border-white/8 bg-wha-card/60 p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-wha/30 hover:shadow-xl hover:shadow-wha/5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-wha/12">
                    <Icon className="size-5 text-wha" />
                  </div>
                  {f.proximamente && (
                    <span className="rounded-full border border-wha-teal/30 bg-wha-teal/10 px-2.5 py-1 text-[11px] font-semibold text-wha-teal">
                      {t.proximamente}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-semibold leading-tight text-wha-fg">{f.title}</h3>
                <ul className="flex flex-col gap-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-2 text-sm leading-snug text-wha-muted">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-wha-teal" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

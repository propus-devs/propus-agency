import Image from "next/image"
import { CheckIcon, PenLineIcon, SirenIcon, ReceiptTextIcon } from "lucide-react"
import MarcoTelefono from "@/components/sections/facturia/MarcoTelefono"
import { cn } from "@/lib/utils"
import type { Lang } from "@/lib/i18n/idiomas"

interface Bloque {
  etiqueta: string
  titulo: string
  cuerpo: string
  puntos: string[]
  alt: string
}

interface Textos {
  urgencias: Bloque
  firma: Bloque
  compras: Bloque
}

/* Todo lo que se afirma aquí existe en el producto. El agente no diagnostica ni
   es un servicio de urgencias: que ningún texto lo sugiera. La lectura
   automática propone los datos; los confirma siempre una persona. */
const textos: Record<Lang, Textos> = {
  es: {
    urgencias: {
      etiqueta: "Urgencias y trato humano",
      titulo: "El agente sabe cuándo apartarse",
      cuerpo:
        "No diagnostica ni aconseja tratamientos: eso es cosa del profesional. Cuando algo parece urgente o el paciente pide hablar con una persona, deja paso a tu equipo.",
      puntos: [
        "Ante una posible urgencia, indica llamar al 112 si es una emergencia.",
        "El hilo pasa a modo humano y el equipo recibe el aviso en el panel.",
        "Si nadie lo atiende, vuelve a avisar.",
        "Desde el primer mensaje se presenta como asistente de IA.",
      ],
      alt: "Chat marcado como posible urgencia, con el agente en pausa y el aviso al equipo",
    },
    firma: {
      etiqueta: "Antes de la visita",
      titulo: "La ficha y el consentimiento, firmados desde su móvil",
      cuerpo:
        "Envías un enlace y el paciente rellena su cuestionario de salud y firma con el dedo, sin instalar nada ni crear una cuenta.",
      puntos: [
        "El enlace es personal, de un solo uso y caduca.",
        "Las respuestas generan las alertas clínicas en su ficha.",
        "Se guarda el texto exacto que firmó.",
        "En menores de 16 años firma su representante.",
      ],
      alt: "Formulario del paciente en el móvil, con el consentimiento informado y el recuadro de firma",
    },
    compras: {
      etiqueta: "Compras",
      titulo: "También lo que compra la clínica",
      cuerpo:
        "Facturas, tickets y albaranes de tus proveedores en el mismo programa que las facturas a pacientes, para tener a mano lo que entra y lo que sale.",
      puntos: [
        "Lectura automática: subes la foto y tú solo revisas.",
        "Pedidos enlazados con sus albaranes y facturas.",
        "Aviso si las cuentas de una factura no cuadran.",
        "Libros de facturas emitidas y recibidas, exportables a CSV.",
      ],
      alt: "Revisión de una factura de proveedor, con el documento a un lado y sus datos al otro",
    },
  },
  en: {
    urgencias: {
      etiqueta: "Emergencies and human care",
      titulo: "The agent knows when to step aside",
      cuerpo:
        "It doesn't diagnose or advise on treatments: that's up to the professional. When something looks urgent or the patient asks for a person, it hands over to your team.",
      puntos: [
        "For a possible emergency, it tells them to call 112.",
        "The thread switches to human mode and the team is notified in the panel.",
        "If nobody picks it up, it notifies again.",
        "From the first message it introduces itself as an AI assistant.",
      ],
      alt: "Chat flagged as a possible emergency, with the agent paused and the team notified (screen in Spanish)",
    },
    firma: {
      etiqueta: "Before the visit",
      titulo: "Intake form and consent, signed on their phone",
      cuerpo:
        "You send a link and the patient fills in their health questionnaire and signs with a finger, with nothing to install and no account to create.",
      puntos: [
        "The link is personal, single-use and expires.",
        "The answers raise the clinical alerts on their record.",
        "The exact text they signed is kept.",
        "For under-16s, their representative signs.",
      ],
      alt: "Patient form on a phone, with the informed consent and the signature box (screen in Spanish)",
    },
    compras: {
      etiqueta: "Purchases",
      titulo: "What the clinic buys, too",
      cuerpo:
        "Invoices, receipts and delivery notes from your suppliers in the same software as patient invoices, so you have what comes in and what goes out at hand.",
      puntos: [
        "Automatic reading: upload the photo and just review it.",
        "Orders linked to their delivery notes and invoices.",
        "A warning if an invoice doesn't add up.",
        "Books of issued and received invoices, exportable to CSV.",
      ],
      alt: "Review of a supplier invoice, with the document on one side and its data on the other (screen in Spanish)",
    },
  },
}

export default function WhaMore({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto flex max-w-6xl flex-col gap-24 px-4">
        <Fila bloque={t.urgencias} icono={<SirenIcon className="size-3.5" />}>
          <Pantalla src="/img/autoclinic/urgencia-claro.png" alt={t.urgencias.alt} />
        </Fila>

        <Fila bloque={t.firma} icono={<PenLineIcon className="size-3.5" />} invertida>
          <div className="mx-auto w-full max-w-64">
            <MarcoTelefono
              src="/img/autoclinic/movil-formulario-claro.png"
              alt={t.firma.alt}
              sizes="16rem"
              className="bg-wha-card"
            />
          </div>
        </Fila>

        <Fila
          bloque={t.compras}
          icono={<ReceiptTextIcon className="size-3.5" />}
        >
          <Pantalla src="/img/autoclinic/compra-revision-claro.png" alt={t.compras.alt} />
        </Fila>
      </div>
    </section>
  )
}

function Fila({
  bloque,
  icono,
  invertida,
  children,
}: {
  bloque: Bloque
  icono: React.ReactNode
  invertida?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-5">
      <div className={cn("lg:col-span-2", invertida && "lg:order-2")}>
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-wha/30 bg-wha/10 px-4 py-1.5 text-xs font-semibold text-wha">
          {icono}
          {bloque.etiqueta}
        </span>
        <h2 className="text-2xl font-semibold tracking-tight text-wha-fg md:text-3xl">
          {bloque.titulo}
        </h2>
        <p className="mt-4 text-wha-muted">{bloque.cuerpo}</p>
        <ul className="mt-6 flex flex-col gap-3">
          {bloque.puntos.map((p) => (
            <li key={p} className="flex gap-2.5 text-sm leading-snug text-wha-muted">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-wha-teal" />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className={cn("lg:col-span-3", invertida && "lg:order-1")}>{children}</div>
    </div>
  )
}

function Pantalla({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
      <Image
        src={src}
        alt={alt}
        width={1900}
        height={1078}
        sizes="(max-width: 1024px) 100vw, 60vw"
        className="h-auto w-full"
      />
    </div>
  )
}

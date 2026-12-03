import Link from "next/link"
import { CheckIcon, MessageSquareIcon, UserPlusIcon, InfinityIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { TiltCtaButton } from "@/components/ui/tilt-cta-button"
import { cn } from "@/lib/utils"
import {
  HUECOS_BASICO,
  HUECOS_CORREOS_MES,
  MARKETING_PRO_MENSAJES,
  PACK_MARKETING,
  PLANES,
  PROFESIONALES_PUBLICADOS,
  RECALL_BASICO,
  RECALL_BASICO_MENSAJES,
  RECORDATORIO_3H,
  tramosPublicados,
} from "@/lib/autoclinic-pricing"
import { ruta, type Lang } from "@/lib/i18n/idiomas"

/* Las cifras salen todas de lib/autoclinic-pricing.ts. Aquí sólo el idioma.
   No se menciona el alta, el prepago anual ni ningún programa de fundadores:
   son palancas de negociación y no van en la web (planes-auto-clinic/PRICING.md).

   Lo que aún no existe en el producto lleva `pronto: true` y se pinta con la
   etiqueta «Próximamente». Cuando se active, se quita la marca y listo. */

/** Miles con el separador del idioma. `es-ES` no agrupa los números de cuatro cifras. */
const miles = (n: number, separador: string) =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, separador)

interface Funcion {
  texto: string
  pronto?: boolean
}

interface Extra {
  titulo: string
  detalle: string
  precio: string
  pronto?: boolean
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  formula: string
  subtitulo: string
  lanzamiento: string
  proximamente: string
  recomendado: string
  profesionales: (n: number) => string
  alMes: string
  sinIva: string
  masDe: string
  presupuesto: string
  presupuestoDetalle: string
  planes: Record<
    "basico" | "pro",
    {
      nombre: string
      lema: string
      porExtra: (euros: number) => string
      todoLoAnterior?: string
      incluye: Funcion[]
    }
  >
  conversacionesPlan: (n: number) => string
  escaleraTitulo: string
  extrasTitulo: string
  extrasSubtitulo: string
  extras: Extra[]
  conversacionesTitulo: string
  conversacionesCifra: (basico: number, pro: number) => string
  conversacionesCuerpo: string
  sinPermanencia: string
  cta: string
  ctaSecundario: string
  marco: string
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Precio",
    titulo: ["Dos planes, ", "sin permanencia"],
    formula: `Básico desde ${PLANES.basico.cuotaBase} € · Pro desde ${PLANES.pro.cuotaBase} €, y cada podólogo más suma ${PLANES.basico.cuotaProfesional} € o ${PLANES.pro.cuotaProfesional} €`,
    subtitulo:
      "Gestión, historia clínica y agente de WhatsApp en los dos. El Pro añade lo que más usa una clínica de podología: el esquema del pie, la facturación y un agente a tu medida.",
    lanzamiento: "Precio de lanzamiento, fijo durante todo 2027",
    proximamente: "Próximamente",
    recomendado: "Recomendado",
    profesionales: (n) => (n === 1 ? "1 podólogo" : `${n} podólogos`),
    alMes: "al mes",
    sinIva: "IVA no incluido",
    masDe: `Más de ${PROFESIONALES_PUBLICADOS} podólogos`,
    presupuesto: "Presupuesto",
    presupuestoDetalle:
      "Las clínicas grandes tienen horarios, gabinetes y circuitos propios. El precio lo cerramos en una llamada, sin que la cuota se dispare. Con más de una sede, lo mismo.",
    planes: {
      basico: {
        nombre: "Básico",
        lema: "Para empezar a delegar la agenda y el WhatsApp.",
        porExtra: (e) => `+ ${e} € por cada podólogo más`,
        incluye: [
          { texto: "Agente de WhatsApp 24 h: agenda, cambia, cancela y responde" },
          { texto: "Agenda por podólogo, con jornada partida y ausencias" },
          { texto: "Fichas de paciente y anamnesis por enlace" },
          { texto: "Bandeja de chats dentro del programa" },
          { texto: "Recordatorio automático 24 h antes de cada cita" },
          { texto: "Reserva pública en tu web con los mismos huecos" },
          { texto: "Exportación de pacientes y datos", pronto: true },
          { texto: "Verificación en dos pasos" },
        ],
      },
      pro: {
        nombre: "Pro",
        lema: "Para llevar también la clínica y la caja con el mismo programa.",
        porExtra: (e) => `+ ${e} € por cada podólogo más`,
        todoLoAnterior: "Todo lo del Básico, y además:",
        incluye: [
          { texto: "Esquema del pie con el historial de evolución de cada lesión" },
          { texto: "Agente a tu medida: nombre, tono, trato y presentación" },
          { texto: "Facturación, cobros y panel de ingresos reales" },
          { texto: "Lectura de facturas por foto (OCR)", pronto: true },
          {
            texto: "Recall de pacientes que llevan mucho tiempo sin contacto",
            pronto: true,
          },
          {
            texto:
              "Autocompletar huecos de última hora: si se cancela una cita con menos de 24 h, el agente ofrece el hueco por correo a pacientes que podrían ocuparlo",
            pronto: true,
          },
          {
            texto: `${MARKETING_PRO_MENSAJES} mensajes de WhatsApp de marketing al mes incluidos para el recall`,
            pronto: true,
          },
        ],
      },
    },
    conversacionesPlan: (n) => `${n} conversaciones al mes por podólogo`,
    escaleraTitulo: "Cuota mensual según el número de podólogos",
    extrasTitulo: "Extras, si los necesitas",
    extrasSubtitulo: "Se añaden o se quitan al mes, sin permanencia.",
    extras: [
      {
        titulo: "Recordatorio 3 h antes de la cita",
        detalle:
          "Solo a quien no confirmó el de 24 h. Mejora la asistencia; lleva coste propio porque cada aviso es un mensaje de WhatsApp más.",
        precio: `${RECORDATORIO_3H} € al mes, en cualquier plan`,
        pronto: true,
      },
      {
        titulo: "Recall de pacientes inactivos",
        detalle: `Escribe por WhatsApp a los pacientes que llevan mucho tiempo sin contacto con la clínica para que vuelvan a reservar. Trae ${RECALL_BASICO_MENSAJES} mensajes al mes; el Pro, ${MARKETING_PRO_MENSAJES}. Se pueden ampliar con packs de ${PACK_MARKETING.mensajes} mensajes por ${PACK_MARKETING.precio} €.`,
        precio: `${RECALL_BASICO} € al mes en el Básico · incluido en el Pro`,
        pronto: true,
      },
      {
        titulo: "Autocompletar huecos de última hora",
        detalle:
          `Si se cancela una cita con menos de 24 horas de antelación, el agente busca pacientes que podrían ocupar ese hueco y les avisa por correo. Se lo queda el primero que responde. Hasta ${miles(HUECOS_CORREOS_MES, ".")} correos al mes.`,
        precio: `${HUECOS_BASICO} € al mes en el Básico · incluido en el Pro`,
        pronto: true,
      },
      {
        titulo: "Sede adicional",
        detalle: "Otra consulta con su propia agenda dentro del mismo programa.",
        precio: "A presupuesto",
      },
    ],
    conversacionesTitulo: "Conversaciones incluidas",
    conversacionesCifra: (b, p) => `${b} en el Básico, ${p} en el Pro`,
    conversacionesCuerpo:
      "Por podólogo y mes. Una clínica con mucho movimiento se queda sobre las 150-200. Los mensajes de WhatsApp y el consumo de la IA van dentro de la cuota: no pagas por mensaje. Si te acercas al cupo te avisamos antes de cobrar nada. Solo los mensajes de WhatsApp de marketing (los del recall) llevan cupo propio, porque Meta cobra más por ellos.",
    sinPermanencia: "Sin permanencia. Avisas y te vas.",
    cta: "Hablamos 15 minutos",
    ctaSecundario: "Ver la bandeja de chats",
    marco:
      "A 35 € la quiropodia, el plan Pro de un podólogo son tres citas al mes y el Básico, menos de dos. Si el agente recupera un no-show a la semana, ya está pagado.",
  },
  en: {
    etiqueta: "Pricing",
    titulo: ["Two plans, ", "no lock-in"],
    formula: `Basic from €${PLANES.basico.cuotaBase} · Pro from €${PLANES.pro.cuotaBase}, and each extra podiatrist adds €${PLANES.basico.cuotaProfesional} or €${PLANES.pro.cuotaProfesional}`,
    subtitulo:
      "Management, clinical records and the WhatsApp agent in both. Pro adds what a podiatry clinic uses most: the foot chart, invoicing and an agent tailored to you.",
    lanzamiento: "Launch price, fixed throughout 2027",
    proximamente: "Coming soon",
    recomendado: "Recommended",
    profesionales: (n) => (n === 1 ? "1 podiatrist" : `${n} podiatrists`),
    alMes: "a month",
    sinIva: "VAT not included",
    masDe: `More than ${PROFESIONALES_PUBLICADOS} podiatrists`,
    presupuesto: "On request",
    presupuestoDetalle:
      "Large clinics have their own hours, rooms and workflows. We settle the price on a call, without the fee getting out of hand. The same goes for more than one site.",
    planes: {
      basico: {
        nombre: "Basic",
        lema: "To start handing off the schedule and WhatsApp.",
        porExtra: (e) => `+ €${e} per extra podiatrist`,
        incluye: [
          { texto: "24 h WhatsApp agent: books, changes, cancels and answers" },
          { texto: "A schedule per podiatrist, with split shifts and absences" },
          { texto: "Patient records and an intake form sent by link" },
          { texto: "A chat inbox inside the software" },
          { texto: "Automatic reminder 24 h before every appointment" },
          { texto: "Public booking on your website, using the same slots" },
          { texto: "Export of patients and data", pronto: true },
          { texto: "Two-step verification" },
        ],
      },
      pro: {
        nombre: "Pro",
        lema: "To run the clinic and the cash desk from the same software.",
        porExtra: (e) => `+ €${e} per extra podiatrist`,
        todoLoAnterior: "Everything in Basic, plus:",
        incluye: [
          { texto: "Foot chart with the evolution history of every lesion" },
          { texto: "An agent tailored to you: name, tone, form of address and greeting" },
          { texto: "Invoicing, payments and a real-income dashboard" },
          { texto: "Reading invoices from a photo (OCR)", pronto: true },
          {
            texto: "Recall of patients who haven't been in touch for a long time",
            pronto: true,
          },
          {
            texto:
              "Last-minute slot filling: if an appointment is cancelled less than 24 h ahead, the agent offers the slot by email to patients who could take it",
            pronto: true,
          },
          {
            texto: `${MARKETING_PRO_MENSAJES} WhatsApp marketing messages a month included for recall`,
            pronto: true,
          },
        ],
      },
    },
    conversacionesPlan: (n) => `${n} conversations a month per podiatrist`,
    escaleraTitulo: "Monthly fee by number of podiatrists",
    extrasTitulo: "Add-ons, if you need them",
    extrasSubtitulo: "Added or removed month by month, no lock-in.",
    extras: [
      {
        titulo: "Reminder 3 h before the appointment",
        detalle:
          "Only for patients who didn't confirm the 24 h one. It improves attendance; it has its own cost because each reminder is one more WhatsApp message.",
        precio: `€${RECORDATORIO_3H} a month, on any plan`,
        pronto: true,
      },
      {
        titulo: "Recall of inactive patients",
        detalle: `Writes on WhatsApp to patients who haven't been in touch with the clinic for a long time so they book again. It comes with ${RECALL_BASICO_MENSAJES} messages a month; Pro, ${MARKETING_PRO_MENSAJES}. You can extend it with packs of ${PACK_MARKETING.mensajes} messages for €${PACK_MARKETING.precio}.`,
        precio: `€${RECALL_BASICO} a month on Basic · included in Pro`,
        pronto: true,
      },
      {
        titulo: "Last-minute slot filling",
        detalle:
          `If an appointment is cancelled less than 24 hours ahead, the agent looks for patients who could take that slot and lets them know by email. The first one to reply gets it. Up to ${miles(HUECOS_CORREOS_MES, ",")} emails a month.`,
        precio: `€${HUECOS_BASICO} a month on Basic · included in Pro`,
        pronto: true,
      },
      {
        titulo: "Additional site",
        detalle: "Another practice with its own schedule inside the same software.",
        precio: "On request",
      },
    ],
    conversacionesTitulo: "Conversations included",
    conversacionesCifra: (b, p) => `${b} on Basic, ${p} on Pro`,
    conversacionesCuerpo:
      "Per podiatrist and month. A busy clinic stays around 150-200. WhatsApp messages and AI usage are inside the fee: you don't pay per message. If you get close to the cap we tell you before charging anything. Only WhatsApp marketing messages (the recall ones) have their own allowance, because Meta charges more for them.",
    sinPermanencia: "No lock-in. Tell us and you're out.",
    cta: "Let's talk for 15 minutes",
    ctaSecundario: "See the chat inbox",
    marco:
      "At €35 a chiropody session, the Pro plan for one podiatrist is three appointments a month and Basic is less than two. If the agent recovers one no-show a week, it has paid for itself.",
  },
}

export default function WhaPricing({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]
  const reservar = ruta("reservar", lang)
  const tramos = tramosPublicados()

  const etiquetaPronto = (
    <span className="ml-2 inline-flex shrink-0 items-center rounded-full border border-wha-alt/40 bg-wha-alt/10 px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wider text-wha-alt">
      {t.proximamente}
    </span>
  )

  return (
    <section id="precios" className="scroll-mt-24 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">

        {/* Cabecera */}
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-wha/30 bg-wha/10 px-4 py-1.5 text-xs font-semibold text-wha">
            {t.etiqueta}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-wha-fg md:text-4xl">
            {t.titulo[0]}
            <span className="bg-linear-to-r from-wha to-wha-teal bg-clip-text text-transparent">
              {t.titulo[1]}
            </span>
          </h2>
          <p className="mt-5 text-lg font-medium text-wha-fg">{t.formula}</p>
          <p className="mt-4 text-wha-muted">{t.subtitulo}</p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-wha-alt/30 bg-wha-alt/10 px-3 py-1 text-xs font-medium text-wha-alt">
            {t.lanzamiento}
          </span>
        </div>

        {/* Los dos planes */}
        <div className="grid gap-5 lg:grid-cols-2">
          {(["basico", "pro"] as const).map((id) => {
            const plan = t.planes[id]
            const cifras = PLANES[id]
            const destacado = id === "pro"
            return (
              <div
                key={id}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-7 backdrop-blur-sm md:p-8",
                  destacado
                    ? "border-wha/50 bg-linear-to-br from-wha/10 via-wha-card to-wha-teal/10"
                    : "border-white/8 bg-wha-card/60"
                )}
              >
                {destacado && (
                  <span className="absolute -top-3 left-7 inline-flex items-center rounded-full bg-linear-to-r from-wha via-wha-alt to-wha-teal px-3 py-1 text-xs font-semibold text-white">
                    {t.recomendado}
                  </span>
                )}
                <h3 className="text-sm font-semibold uppercase tracking-widest text-wha">
                  {plan.nombre}
                </h3>
                <p className="mt-2 text-sm text-wha-muted">{plan.lema}</p>

                <p className="mt-6 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight text-wha-fg">
                    {cifras.cuotaBase} €
                  </span>
                  <span className="text-sm text-wha-muted">
                    {t.alMes} · {t.profesionales(1)}
                  </span>
                </p>
                <p className="mt-1.5 text-sm font-medium text-wha-teal">
                  {plan.porExtra(cifras.cuotaProfesional)}
                </p>

                <div className="my-6 h-px bg-white/8" />

                {plan.todoLoAnterior && (
                  <p className="mb-3 text-sm font-semibold text-wha-fg">
                    {plan.todoLoAnterior}
                  </p>
                )}
                <ul className="grid gap-2.5">
                  {plan.incluye.map((f) => (
                    <li key={f.texto} className="flex items-start gap-2.5 text-sm text-wha-muted">
                      <CheckIcon className="mt-0.5 size-4 shrink-0 text-wha-teal" />
                      <span>
                        {f.texto}
                        {f.pronto && etiquetaPronto}
                      </span>
                    </li>
                  ))}
                </ul>

                <p className="mt-6 flex items-center gap-2 border-t border-white/8 pt-5 text-sm font-medium text-wha-fg">
                  <MessageSquareIcon className="size-4 shrink-0 text-wha-teal" />
                  {t.conversacionesPlan(cifras.conversaciones)}
                </p>
              </div>
            )
          })}
        </div>

        {/* La escalera, hasta donde se publica */}
        <div className="mt-10 rounded-2xl border border-white/8 bg-wha-card/60 p-6 backdrop-blur-sm md:p-8">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-wha">
            {t.escaleraTitulo}
          </h3>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-widest text-wha-muted">
                  <th scope="col" className="pb-3 font-medium" />
                  <th scope="col" className="pb-3 text-right font-medium">
                    {t.planes.basico.nombre}
                  </th>
                  <th scope="col" className="pb-3 text-right font-medium">
                    {t.planes.pro.nombre}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tramos.map((tramo) => (
                  <tr key={tramo.profesionales} className="border-t border-white/8">
                    <th scope="row" className="py-3 pr-4 font-medium text-wha-fg">
                      {t.profesionales(tramo.profesionales)}
                    </th>
                    <td className="py-3 text-right tabular-nums text-wha-fg">
                      {tramo.basico} €
                    </td>
                    <td className="py-3 text-right tabular-nums text-wha-fg">
                      {tramo.pro} €
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-dashed border-wha-teal/40">
                  <th scope="row" className="py-3 pr-4 font-medium text-wha-teal">
                    {t.masDe}
                  </th>
                  <td colSpan={2} className="py-3 text-right text-wha-teal">
                    <span className="inline-flex items-center gap-2">
                      <InfinityIcon className="size-4" />
                      {t.presupuesto}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-wha-muted/80">
            {t.alMes} · {t.sinIva}
          </p>
        </div>

        {/* Extras */}
        <div className="mt-10">
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-wha-fg">{t.extrasTitulo}</h3>
            <p className="mt-1 text-sm text-wha-muted">{t.extrasSubtitulo}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {t.extras.map((extra) => (
              <div
                key={extra.titulo}
                className="flex flex-col rounded-2xl border border-white/8 bg-wha-card/60 p-6 backdrop-blur-sm"
              >
                <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-wha/15">
                  <PlusIcon className="size-5 text-wha" />
                </div>
                <h4 className="font-semibold text-wha-fg">
                  {extra.titulo}
                  {extra.pronto && etiquetaPronto}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-wha-muted">{extra.detalle}</p>
                <p className="mt-auto pt-4 text-sm font-semibold text-wha-teal">{extra.precio}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Conversaciones incluidas */}
        <div className="mt-10 rounded-2xl border border-wha-teal/25 bg-wha-teal/5 p-7">
          <div className="flex items-start gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-wha-teal/15">
              <MessageSquareIcon className="size-5 text-wha-teal" />
            </div>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-wha-teal">
                {t.conversacionesTitulo}
              </h3>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-wha-fg">
                {t.conversacionesCifra(
                  PLANES.basico.conversaciones,
                  PLANES.pro.conversaciones
                )}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-wha-muted">
                {t.conversacionesCuerpo}
              </p>
            </div>
          </div>
        </div>

        {/* Clínicas grandes */}
        <div className="mt-5 flex items-start gap-4 rounded-2xl border border-dashed border-wha/30 bg-wha/5 p-7">
          <div className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl bg-wha/15">
            <UserPlusIcon className="size-5 text-wha" />
          </div>
          <div>
            <h3 className="font-semibold text-wha-fg">{t.masDe}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-wha-muted">
              {t.presupuestoDetalle}
            </p>
          </div>
        </div>

        {/* Cierre */}
        <div className="mt-14 flex flex-col items-center gap-6 text-center">
          <p className="max-w-2xl text-lg leading-relaxed text-wha-muted">{t.marco}</p>
          <p className="text-sm font-medium text-wha-teal">{t.sinPermanencia}</p>
          <div className="flex flex-col gap-4 sm:flex-row">
            <TiltCtaButton
              tone="wha"
              flat
              size="lg"
              className="h-11 bg-linear-to-r from-wha via-wha-alt to-wha-teal px-7 font-semibold text-white hover:opacity-90"
              asChild
            >
              <Link href={reservar}>{t.cta}</Link>
            </TiltCtaButton>
            <Button
              variant="outline"
              size="lg"
              className="h-11 border-wha-fg/20 px-7 text-wha-fg hover:bg-wha-card"
              asChild
            >
              <Link href="#bandeja">{t.ctaSecundario}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

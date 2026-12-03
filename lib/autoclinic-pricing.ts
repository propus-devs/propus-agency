/**
 * Precios y aritmética de la calculadora de AutoClinic.
 *
 * Funciones puras, sin React: se pueden leer, probar y reutilizar desde
 * cualquier sitio. Aquí no hay ningún supuesto escondido — los dos únicos
 * supuestos de la calculadora (no-shows que evita el agente y horas que se
 * lleva) los introduce quien la usa, nunca este archivo.
 */

/* ── Precio ───────────────────────────────────────────────────────────────
   Decidido el 2026-11-24: dos planes, Básico y Pro, cada uno con «la consulta
   (1 podólogo) y tanto por cada podólogo más». Sustituye al plan único de
   99 € + 45 € del 2026-11-14. Importes sin IVA, sin alta y sin permanencia.

   Dos cosas que NO se publican, por decisión de planes-auto-clinic/PRICING.md:
   el alta (palanca de negociación) y el prepago anual (última palanca de
   cierre). Por eso ALTA vive aquí pero no aparece en la página. Tampoco se
   publica ningún programa de fundadores: si hay un precio especial lo pacta
   Xexu en persona y va en el contrato como condición particular. */

export type Plan = "basico" | "pro"

export const PLANES: Record<
  Plan,
  {
    /** Cuota mensual de la consulta de un profesional. */
    cuotaBase: number
    /** Lo que suma cada profesional a partir del segundo. */
    cuotaProfesional: number
    /**
     * Tope de uso justo: conversaciones del agente por profesional y mes.
     * El uso real de una clínica con mucho movimiento ronda las 150-200: el
     * Básico lo cubre con holgura y el Pro lo triplica.
     */
    conversaciones: number
  }
> = {
  basico: { cuotaBase: 59, cuotaProfesional: 25, conversaciones: 250 },
  pro: { cuotaBase: 99, cuotaProfesional: 45, conversaciones: 500 },
}

/**
 * Hasta cuántos profesionales se publica la tarifa. A partir del siguiente va
 * por presupuesto: es donde el margen baja del 60 % y donde más soporte
 * consume la clínica, así que pasa por una llamada y no por una tabla.
 */
export const PROFESIONALES_PUBLICADOS = 4

/* Extras. Los mensajes de marketing de WhatsApp los cobra Meta más caros que
   los de servicio (en España, entre 0,05 y 0,07 € cada uno según la fuente):
   de ahí que el recall lleve cupo propio y no vaya en las conversaciones.
   Ninguno de los extras existe todavía en el producto: en la web llevan la
   etiqueta «Próximamente» hasta que se activen (antes de enero de 2027).

   Fijados el 2026-11-25 con una regla: el Básico con los dos extras suma lo
   mismo que el Pro (59 + 25 + 15 = 99 €) y aun así le faltan el esquema del
   pie, el agente a medida, la facturación y el OCR. Lo vigila
   lib/autoclinic-pricing.test.mjs.

   Los huecos de última hora van por CORREO (Resend), no por WhatsApp: no gastan
   cupo de marketing y su coste es casi nulo. NO se publica cuántos pacientes
   reciben el aviso por hueco (internamente, un máximo pequeño); sí el tope
   mensual de correos. */

/** Recordatorio 3 h antes de la cita, solo a quien no confirmó el de 24 h. */
export const RECORDATORIO_3H = 9
/**
 * Recall de pacientes que llevan mucho sin contacto, como extra del Básico.
 * Coste nuestro: RECALL_BASICO_MENSAJES × ~0,065 € ≈ 6,5 € al mes como mucho.
 */
export const RECALL_BASICO = 25
/**
 * Autocompletar huecos de última hora (por correo), como extra del Básico.
 * Coste nuestro: ≈ 0 (un correo de Resend cuesta menos de 0,001 €).
 */
export const HUECOS_BASICO = 15
/** Tope de uso justo de correos al mes de los huecos de última hora. */
export const HUECOS_CORREOS_MES = 3000
/**
 * Mensajes de marketing de WhatsApp al mes que trae el Pro dentro de la cuota
 * para el recall. Más que los del extra del Básico (100), para que el Pro
 * siga siendo el más completo; se amplía si se queda corto.
 */
export const MARKETING_PRO_MENSAJES = 150
/** Mensajes de marketing de WhatsApp al mes del extra de recall del Básico. */
export const RECALL_BASICO_MENSAJES = 100
/**
 * Pack para ampliar los mensajes de marketing. A 0,12 € el mensaje es casi el
 * doble de lo que nos cobra Meta: no se pierde dinero aunque suba la tarifa.
 */
export const PACK_MARKETING = { mensajes: 100, precio: 12 } as const

/** Alta y puesta en marcha, pago único. No se publica en la web. */
export const ALTA = 300

export const MIN_PROFESIONALES = 1
export const MAX_PROFESIONALES = 20

/** Semanas por mes (52 / 12), para pasar de horas semanales a mensuales. */
export const SEMANAS_POR_MES = 4.33

function acotar(profesionales: number): number {
  return Math.min(
    MAX_PROFESIONALES,
    Math.max(MIN_PROFESIONALES, Math.round(profesionales))
  )
}

/**
 * Cuota mensual: la base más cada profesional a partir del segundo. Sin plan,
 * el Pro: es el recomendado y el que da el balance más prudente.
 */
export function cuotaMensual(profesionales: number, plan: Plan = "pro"): number {
  const { cuotaBase, cuotaProfesional } = PLANES[plan]
  return cuotaBase + cuotaProfesional * (acotar(profesionales) - 1)
}

/** Conversaciones del agente incluidas al mes con ese número de profesionales. */
export function conversacionesIncluidas(
  profesionales: number,
  plan: Plan = "pro"
): number {
  return PLANES[plan].conversaciones * acotar(profesionales)
}

/** Los tramos que se publican en la página: de 1 a PROFESIONALES_PUBLICADOS. */
export function tramosPublicados(): {
  profesionales: number
  basico: number
  pro: number
}[] {
  return Array.from({ length: PROFESIONALES_PUBLICADOS }, (_, i) => ({
    profesionales: i + 1,
    basico: cuotaMensual(i + 1, "basico"),
    pro: cuotaMensual(i + 1, "pro"),
  }))
}

/**
 * Cuántos no-shows hay que evitar al mes para que la cuota se pague sola.
 * Es una división, no una estimación: por eso preside el panel de resultados.
 */
export function noShowsParaCubrirCuota(
  cuota: number,
  precioMedio: number
): number | null {
  if (precioMedio <= 0) return null
  return Math.ceil(cuota / precioMedio)
}

/** La misma división sin redondear, para poder enseñar la aritmética. */
export function citasEquivalentes(
  cuota: number,
  precioMedio: number
): number | null {
  if (precioMedio <= 0) return null
  return cuota / precioMedio
}

/**
 * Punto de partida para el campo editable de no-shows evitados: uno de cada
 * tres de los actuales. Es solo una sugerencia, el usuario la reescribe.
 */
export function sugerenciaNoShowsEvitados(noShowsActuales: number): number {
  if (noShowsActuales <= 0) return 1
  return Math.max(1, Math.round(noShowsActuales / 3))
}

/** Lo que vale una hora de consulta, según precio y duración de la cita. */
export function valorHora(
  precioMedio: number,
  duracionCita: number
): number | null {
  if (precioMedio <= 0 || duracionCita <= 0) return null
  return (precioMedio * 60) / duracionCita
}

/**
 * Punto de partida para el campo editable de horas: la mitad de las que
 * dedica hoy, en tramos de media hora. También es solo una sugerencia.
 */
export function sugerenciaHorasAgente(horasSemana: number): number {
  if (horasSemana <= 0) return 0.5
  return Math.max(0.5, Math.round((horasSemana / 2) * 2) / 2)
}

/** Horas al mes a partir de horas a la semana. */
export function horasAlMes(horasSemana: number): number {
  return horasSemana * SEMANAS_POR_MES
}

/** Balance mensual: lo recuperado menos la cuota. Puede salir negativo. */
export function balanceMensual(
  noShowsEvitados: number,
  precioMedio: number,
  cuota: number
): number {
  return noShowsEvitados * precioMedio - cuota
}

/** Meses que tarda el alta en amortizarse. null si el balance no la cubre. */
export function mesesParaAmortizarAlta(balance: number): number | null {
  if (balance <= 0) return null
  return Math.ceil(ALTA / balance)
}

/* ── Formato ──────────────────────────────────────────────────────────────
   Siempre es-ES: coma decimal y el símbolo detrás. Nunca toFixed, que
   escribe el punto anglosajón. */

const fmtEuros = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const fmtDecimal = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const fmtEntero = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
})

function esValido(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

/** Euros sin decimales. Un valor imposible se muestra como raya, nunca NaN. */
export function euros(v: number | null | undefined): string {
  return esValido(v) ? fmtEuros.format(v) : "—"
}

/** Citas y horas, con un decimal. */
export function decimal(v: number | null | undefined): string {
  return esValido(v) ? fmtDecimal.format(v) : "—"
}

/** Enteros sueltos. */
export function entero(v: number | null | undefined): string {
  return esValido(v) ? fmtEntero.format(v) : "—"
}

/**
 * Catálogo de tarifas y plantillas «de serie» del generador. Puro, para poder
 * probarlo. Son los precios que ya se publican (o se ofrecen) y el orden de
 * montaje de los contratos; NO hay aquí ningún texto de cláusula (vive solo en
 * la base: este repositorio es público).
 *
 * Todo lo que sale de aquí se puede editar en cada documento: el catálogo solo
 * ahorra escribirlo. Lo que no existe todavía en un producto (los extras
 * «Próximamente» de AutoClinic, el channel manager) no se ofrece como partida.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import { PLANES } from "../autoclinic-pricing.ts"
import { MAX_PARTIDAS, MAX_PRECIO_CENT } from "./modelo.ts"
import type { Contenido, Partida, Servicio, TipoDocumento } from "./modelo.ts"

/**
 * Qué papel juega una tarifa al elegir un plan antes de crear el documento: el alta (pago único),
 * la cuota (mensual o anual) o un extra suelto. Se elige uno de cada papel, sin atar el alta a la
 * cuota: así se pueden mezclar (alta de un plan con la cuota de otro) para dar flexibilidad.
 */
export type GrupoTarifa = "alta" | "cuota" | "extra"

export type Tarifa = {
  id: string
  servicio: Servicio
  /** El texto con que se elige en el editor. */
  nombre: string
  partida: Partida
  /** Solo las tarifas con grupo salen en el selector de plan de «Nuevo documento». */
  grupo?: GrupoTarifa
}

const euros = (e: number) => Math.round(e * 100)

/*
 * RuralProp tiene dos planes. Se puede elegir el alta de uno y la cuota del otro (ver `partidasDePlan`).
 *
 * PLAN A «Gestión» (14-dic), para quien ya tiene web (se conserva la suya o se recrea): panel de gestión.
 *  - alta 250 € (1 alojamiento) / 350 € (2 a 5) / desde 450 € (más de 5: se edita);
 *  - cuota 29 € (1) / 39 € (2 o 3) / 49 € (4 o 5) / desde 59 € (más de 5) al mes, o 10 meses al año
 *    si paga el año por adelantado (dos meses gratis);
 *  - alta con recreación de la web actual: 250 € de entrada, pero es un precio blando que se edita;
 *  - extras: bono de 3 h de desarrollo a medida (100 €) y hora suelta (40 €).
 *  - No se ofrece el channel manager (aún no existe), como dice la cabecera de este archivo.
 *
 * PLAN B, el servicio completo con web nueva (decidido el 25-nov, ver la memoria del generador):
 *  - alta 775 € (1 alojamiento) / 850 € (2 a 5) / desde 925 € (más de 5: se edita);
 *  - Básico 10 €/mes; Pro 18,75 €/mes o 15,50 €/mes pagando el año;
 *  - SES.Hospedajes incluido en el Pro y aparte en el Básico (15 €/mes);
 *  - valor por separado de lo incluido (Anexo IV del paquete): Básico 70 €, Pro 95 € al mes,
 *    contando la hora de cambios de código (35 €) como línea propia. Pendiente de que Xexu lo confirme.
 */
const RURALPROP: Tarifa[] = [
  {
    id: "rp-alta-1",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan B · Alta · 1 alojamiento (775 €)",
    partida: { concepto: "Alta del sitio web con reservas (1 alojamiento)", cantidad: 1, precioCent: euros(775), periodicidad: "unico" },
  },
  {
    id: "rp-alta-2-5",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan B · Alta · de 2 a 5 alojamientos (850 €)",
    partida: { concepto: "Alta del sitio web con reservas (de 2 a 5 alojamientos)", cantidad: 1, precioCent: euros(850), periodicidad: "unico" },
  },
  {
    id: "rp-alta-6",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan B · Alta · más de 5 alojamientos (desde 925 €, edítalo)",
    partida: { concepto: "Alta del sitio web con reservas (más de 5 alojamientos)", cantidad: 1, precioCent: euros(925), periodicidad: "unico" },
  },
  {
    id: "rp-basico",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan B · Cuota Básico (10 € al mes)",
    partida: {
      concepto: "Plan Básico: alojamiento, mantenimiento y servicios mensuales (Anexo IV)",
      cantidad: 1,
      precioCent: euros(10),
      periodicidad: "mensual",
      valorCent: euros(70),
    },
  },
  {
    id: "rp-pro",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan B · Cuota Pro, pago mensual (18,75 € al mes)",
    partida: {
      concepto: "Plan Pro: alojamiento, mantenimiento y servicios mensuales (Anexo IV)",
      cantidad: 1,
      precioCent: euros(18.75),
      periodicidad: "mensual",
      valorCent: euros(95),
    },
  },
  {
    id: "rp-pro-anual",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan B · Cuota Pro, pago anual (15,50 € al mes = 186 € al año)",
    partida: {
      concepto: "Plan Pro, pago anual por adelantado (equivale a 15,50 € al mes; Anexo IV)",
      cantidad: 1,
      precioCent: euros(15.5 * 12),
      periodicidad: "anual",
      valorCent: euros(95 * 12),
    },
  },
  {
    id: "rp-ses",
    servicio: "ruralprop",
    grupo: "extra",
    nombre: "Plan B · SES.Hospedajes para el plan Básico (15 € al mes)",
    partida: {
      concepto: "Alta masiva de viajeros (SES.Hospedajes) con correos automáticos",
      cantidad: 1,
      precioCent: euros(15),
      periodicidad: "mensual",
    },
  },

  // ── Plan A «Gestión»: panel de gestión para quien ya tiene web ──────────
  {
    id: "rp-a-alta-1",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan A · Alta · 1 alojamiento (250 €)",
    partida: { concepto: "Alta del panel de gestión de reservas RuralProp (1 alojamiento)", cantidad: 1, precioCent: euros(250), periodicidad: "unico" },
  },
  {
    id: "rp-a-alta-2-5",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan A · Alta · de 2 a 5 alojamientos (350 €)",
    partida: { concepto: "Alta del panel de gestión de reservas RuralProp (de 2 a 5 alojamientos)", cantidad: 1, precioCent: euros(350), periodicidad: "unico" },
  },
  {
    id: "rp-a-alta-6",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan A · Alta · más de 5 alojamientos (desde 450 €, edítalo)",
    partida: { concepto: "Alta del panel de gestión de reservas RuralProp (más de 5 alojamientos)", cantidad: 1, precioCent: euros(450), periodicidad: "unico" },
  },
  {
    id: "rp-a-alta-web",
    servicio: "ruralprop",
    grupo: "alta",
    nombre: "Plan A · Alta + recreación de su web actual (250 €, precio flexible)",
    partida: { concepto: "Alta del panel de gestión de reservas RuralProp y recreación de la web actual del cliente", cantidad: 1, precioCent: euros(250), periodicidad: "unico" },
  },
  {
    id: "rp-a-cuota-1",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota · 1 alojamiento (29 € al mes)",
    partida: { concepto: "Cuota mensual del panel de gestión RuralProp (1 alojamiento): alojamiento, mantenimiento y soporte", cantidad: 1, precioCent: euros(29), periodicidad: "mensual" },
  },
  {
    id: "rp-a-cuota-2-3",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota · 2 o 3 alojamientos (39 € al mes)",
    partida: { concepto: "Cuota mensual del panel de gestión RuralProp (2 o 3 alojamientos): alojamiento, mantenimiento y soporte", cantidad: 1, precioCent: euros(39), periodicidad: "mensual" },
  },
  {
    id: "rp-a-cuota-4-5",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota · 4 o 5 alojamientos (49 € al mes)",
    partida: { concepto: "Cuota mensual del panel de gestión RuralProp (4 o 5 alojamientos): alojamiento, mantenimiento y soporte", cantidad: 1, precioCent: euros(49), periodicidad: "mensual" },
  },
  {
    id: "rp-a-cuota-6",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota · más de 5 alojamientos (desde 59 € al mes, edítalo)",
    partida: { concepto: "Cuota mensual del panel de gestión RuralProp (más de 5 alojamientos): alojamiento, mantenimiento y soporte", cantidad: 1, precioCent: euros(59), periodicidad: "mensual" },
  },
  {
    id: "rp-a-anual-1",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota anual · 1 alojamiento (290 € al año = 10 meses)",
    partida: { concepto: "Cuota anual por adelantado del panel de gestión RuralProp (1 alojamiento; equivale a 10 meses de 29 €)", cantidad: 1, precioCent: euros(29 * 10), periodicidad: "anual" },
  },
  {
    id: "rp-a-anual-2-3",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota anual · 2 o 3 alojamientos (390 € al año = 10 meses)",
    partida: { concepto: "Cuota anual por adelantado del panel de gestión RuralProp (2 o 3 alojamientos; equivale a 10 meses de 39 €)", cantidad: 1, precioCent: euros(39 * 10), periodicidad: "anual" },
  },
  {
    id: "rp-a-anual-4-5",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota anual · 4 o 5 alojamientos (490 € al año = 10 meses)",
    partida: { concepto: "Cuota anual por adelantado del panel de gestión RuralProp (4 o 5 alojamientos; equivale a 10 meses de 49 €)", cantidad: 1, precioCent: euros(49 * 10), periodicidad: "anual" },
  },
  {
    id: "rp-a-anual-6",
    servicio: "ruralprop",
    grupo: "cuota",
    nombre: "Plan A · Cuota anual · más de 5 alojamientos (desde 590 € al año, edítalo)",
    partida: { concepto: "Cuota anual por adelantado del panel de gestión RuralProp (más de 5 alojamientos; equivale a 10 meses de 59 €)", cantidad: 1, precioCent: euros(59 * 10), periodicidad: "anual" },
  },
  {
    id: "rp-a-bono-3h",
    servicio: "ruralprop",
    grupo: "extra",
    nombre: "Extra · Bono de 3 horas de desarrollo a medida (100 €)",
    partida: { concepto: "Bono de 3 horas de desarrollo a medida (la hora suelta son 40 €)", cantidad: 1, precioCent: euros(100), periodicidad: "unico" },
  },
  {
    id: "rp-a-hora",
    servicio: "ruralprop",
    grupo: "extra",
    nombre: "Extra · Hora de desarrollo a medida (40 €, cambia la cantidad)",
    partida: { concepto: "Hora de desarrollo a medida", cantidad: 1, precioCent: euros(40), periodicidad: "unico" },
  },
]

/* AutoClinic: los planes salen de lib/autoclinic-pricing.ts (lo mismo que publica la web). Los extras
   (recall, huecos de última hora, recordatorio de 3 h) aún no existen y por eso no están aquí. */
const AUTOCLINIC: Tarifa[] = [
  {
    id: "ac-basico",
    servicio: "autoclinic",
    nombre: `Plan Básico (${PLANES.basico.cuotaBase} € al mes, 1 profesional)`,
    partida: { concepto: "AutoClinic, plan Básico (consulta con 1 profesional)", cantidad: 1, precioCent: euros(PLANES.basico.cuotaBase), periodicidad: "mensual" },
  },
  {
    id: "ac-basico-prof",
    servicio: "autoclinic",
    nombre: `Profesional adicional, plan Básico (${PLANES.basico.cuotaProfesional} € al mes)`,
    partida: { concepto: "Profesional adicional, plan Básico", cantidad: 1, precioCent: euros(PLANES.basico.cuotaProfesional), periodicidad: "mensual" },
  },
  {
    id: "ac-pro",
    servicio: "autoclinic",
    nombre: `Plan Pro (${PLANES.pro.cuotaBase} € al mes, 1 profesional)`,
    partida: { concepto: "AutoClinic, plan Pro (consulta con 1 profesional)", cantidad: 1, precioCent: euros(PLANES.pro.cuotaBase), periodicidad: "mensual" },
  },
  {
    id: "ac-pro-prof",
    servicio: "autoclinic",
    nombre: `Profesional adicional, plan Pro (${PLANES.pro.cuotaProfesional} € al mes)`,
    partida: { concepto: "Profesional adicional, plan Pro", cantidad: 1, precioCent: euros(PLANES.pro.cuotaProfesional), periodicidad: "mensual" },
  },
]

/* FacturIA: 19 € al mes con un tope de 100 documentos (components/sections/facturia/FacturiaPricing.tsx). */
const FACTURIA: Tarifa[] = [
  {
    id: "fi-plan",
    servicio: "facturia",
    nombre: "FacturIA (19 € al mes, hasta 100 documentos)",
    partida: { concepto: "FacturIA, hasta 100 documentos al mes", cantidad: 1, precioCent: euros(19), periodicidad: "mensual" },
  },
]

export const TARIFAS: Tarifa[] = [...RURALPROP, ...AUTOCLINIC, ...FACTURIA]

export function tarifasDe(servicio: Servicio): Tarifa[] {
  return TARIFAS.filter((t) => t.servicio === servicio)
}

// ── Plantillas de serie ────────────────────────────────────────────────────

export type PlantillaSerie = {
  /** Se elige en «Nuevo documento» como `serie:<id>`. */
  id: string
  nombre: string
  tipo: TipoDocumento
  servicio: Servicio
  /** Códigos de cláusula en el orden del documento. Los que no estén en la biblioteca se saltan. */
  codigos: string[]
  /** Lo que se rellena de entrada (editable). */
  contenido: Pick<Contenido, "variables" | "partidas" | "notas" | "ivaPct">
}

/**
 * Orden de montaje de un contrato de RuralProp (sección 1 del paquete de cláusulas).
 * Falta a propósito la cláusula de impuestos: FIS-01 (inversión del sujeto pasivo) o
 * FIS-02 (IVA aparte) se elige a mano en cada contrato, según lo que diga el asesor.
 */
const ORDEN_RURALPROP = [
  "DECL-01", "OBJ-01", "RP-01", "RP-02",
  "RP-03", "ACE-01", "GAR-01", "CAM-01", "OBL-01", "RP-14",
  "RP-04", "RP-05", "RP-06", "RP-07", "RP-08", "RP-12", "RP-13", "TER-01",
  "PRE-01", "PRE-02", "PAG-01", "PAG-04", "PAG-02", "RP-09",
  "RP-10", "RP-11", "PI-03", "PI-04", "DUR-01", "DUR-02", "RES-01", "RES-02", "RES-03",
  "RESP-01", "RESP-02", "RESP-03", "RESP-04", "SOP-01", "SOP-02", "SOP-03",
  "DAT-01", "DAT-02", "DAT-03", "DAT-04", "DAT-05", "CON-01",
  "CES-01", "COM-01", "FIR-01", "INT-01", "LEY-01",
  "ANX-01", "ANX-02", "ANX-03", "ANX-04",
]

/** Valores por defecto de RuralProp decididos el 25-nov (todos editables en el documento). */
const VARIABLES_RURALPROP: Record<string, string> = {
  plazo_pago_dias: "30",
  plazo_devolucion_dias: "15",
  horas_mantenimiento: "una (1) hora al mes, no acumulable",
  plazo_revision: "diez (10) días naturales",
  rondas_cambios: "dos (2)",
  plazo_materiales: "quince (15) días naturales",
  plazo_respuesta_cliente: "siete (7) días naturales",
  componentes_terceros: "Ninguno.",
  numero_alojamientos: "1",
}

const partidaDe = (id: string): Partida => {
  const t = TARIFAS.find((x) => x.id === id)
  if (!t) throw new Error(`Tarifa desconocida: ${id}`)
  return { ...t.partida }
}

// ── Elegir el plan antes de crear el documento ─────────────────────────────

/** Lo que se elige en «Nuevo documento» (RuralProp): una tarifa de alta, una de cuota y los extras que haga falta. */
export type EleccionPlan = {
  alta?: string
  cuota?: string
  extras?: string[]
  /** Si se da, sustituye el precio de lista del alta (céntimos): para el cliente al que se le hace un precio. */
  precioAltaCent?: number
  /** Ídem para la cuota. */
  precioCuotaCent?: number
}

/** Códigos de error (con su texto en `lib/admin/mensajes.ts`). */
export type ErrorPlan = "plan-tarifa" | "plan-precio" | "plan-precio-sin-tarifa" | "plan-demasiadas"

export type ResultadoPlan = { ok: true; partidas: Partida[] } | { ok: false; error: ErrorPlan }

/** Una tarifa de RuralProp con el grupo que toca, o null si el id no existe o es de otro papel. */
function tarifaElegida(id: string | undefined, grupo: GrupoTarifa): Tarifa | null {
  if (!id) return null
  const t = TARIFAS.find((x) => x.id === id)
  return t && t.servicio === "ruralprop" && t.grupo === grupo ? t : null
}

const precioValido = (cent: number) => Number.isInteger(cent) && cent > 0 && cent <= MAX_PRECIO_CENT

/**
 * Las partidas de lo elegido, en el orden en que se leen: alta, cuota y extras. El alta y la cuota se
 * eligen por separado (no hay «paquetes»), así que se pueden mezclar planes: el alta del A con la cuota
 * del B, un alta sin cuota, etc. Todo sigue siendo editable después en el documento.
 * Sin elegir nada devuelve una lista vacía (el documento nace como hasta ahora).
 */
export function partidasDePlan(e: EleccionPlan): ResultadoPlan {
  const altaId = e.alta?.trim() || undefined
  const cuotaId = e.cuota?.trim() || undefined
  const alta = tarifaElegida(altaId, "alta")
  const cuota = tarifaElegida(cuotaId, "cuota")
  if ((altaId && !alta) || (cuotaId && !cuota)) return { ok: false, error: "plan-tarifa" }
  const extras: Tarifa[] = []
  for (const id of e.extras ?? []) {
    const t = tarifaElegida(id, "extra")
    if (!t) return { ok: false, error: "plan-tarifa" }
    if (!extras.includes(t)) extras.push(t)
  }
  if (e.precioAltaCent !== undefined && !alta) return { ok: false, error: "plan-precio-sin-tarifa" }
  if (e.precioCuotaCent !== undefined && !cuota) return { ok: false, error: "plan-precio-sin-tarifa" }
  for (const p of [e.precioAltaCent, e.precioCuotaCent]) {
    if (p !== undefined && !precioValido(p)) return { ok: false, error: "plan-precio" }
  }
  const partidas: Partida[] = []
  if (alta) partidas.push({ ...alta.partida, precioCent: e.precioAltaCent ?? alta.partida.precioCent })
  if (cuota) partidas.push({ ...cuota.partida, precioCent: e.precioCuotaCent ?? cuota.partida.precioCent })
  for (const t of extras) partidas.push({ ...t.partida })
  if (partidas.length > MAX_PARTIDAS) return { ok: false, error: "plan-demasiadas" }
  return { ok: true, partidas }
}

export const PLANTILLAS_SERIE: PlantillaSerie[] = [
  {
    id: "ruralprop-contrato",
    nombre: "RuralProp · contrato completo (orden del paquete de cláusulas)",
    tipo: "contrato",
    servicio: "ruralprop",
    codigos: ORDEN_RURALPROP,
    contenido: {
      variables: VARIABLES_RURALPROP,
      partidas: [partidaDe("rp-alta-1"), partidaDe("rp-basico")],
      notas: "",
      ivaPct: 21,
    },
  },
  {
    id: "ruralprop-presupuesto",
    nombre: "RuralProp · presupuesto Plan B (alta + plan Básico)",
    tipo: "presupuesto",
    servicio: "ruralprop",
    codigos: [],
    contenido: {
      variables: {},
      partidas: [partidaDe("rp-alta-1"), partidaDe("rp-basico")],
      notas: "",
      ivaPct: 21,
    },
  },
  {
    id: "ruralprop-presupuesto-a",
    nombre: "RuralProp · presupuesto Plan A (alta + cuota, 1 alojamiento)",
    tipo: "presupuesto",
    servicio: "ruralprop",
    codigos: [],
    contenido: {
      variables: {},
      partidas: [partidaDe("rp-a-alta-1"), partidaDe("rp-a-cuota-1")],
      notas: "",
      ivaPct: 21,
    },
  },
]

export function plantillaSerie(id: string): PlantillaSerie | null {
  return PLANTILLAS_SERIE.find((p) => p.id === id) ?? null
}

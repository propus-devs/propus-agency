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
import type { Contenido, Partida, Servicio, TipoDocumento } from "./modelo.ts"

export type Tarifa = {
  id: string
  servicio: Servicio
  /** El texto con que se elige en el editor. */
  nombre: string
  partida: Partida
}

const euros = (e: number) => Math.round(e * 100)

/*
 * RuralProp (decidido el 25-nov, ver la memoria del generador):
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
    nombre: "Alta · 1 alojamiento (775 €)",
    partida: { concepto: "Alta del sitio web con reservas (1 alojamiento)", cantidad: 1, precioCent: euros(775), periodicidad: "unico" },
  },
  {
    id: "rp-alta-2-5",
    servicio: "ruralprop",
    nombre: "Alta · de 2 a 5 alojamientos (850 €)",
    partida: { concepto: "Alta del sitio web con reservas (de 2 a 5 alojamientos)", cantidad: 1, precioCent: euros(850), periodicidad: "unico" },
  },
  {
    id: "rp-alta-6",
    servicio: "ruralprop",
    nombre: "Alta · más de 5 alojamientos (desde 925 €, edítalo)",
    partida: { concepto: "Alta del sitio web con reservas (más de 5 alojamientos)", cantidad: 1, precioCent: euros(925), periodicidad: "unico" },
  },
  {
    id: "rp-basico",
    servicio: "ruralprop",
    nombre: "Plan Básico (10 € al mes)",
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
    nombre: "Plan Pro, pago mensual (18,75 € al mes)",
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
    nombre: "Plan Pro, pago anual (15,50 € al mes = 186 € al año)",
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
    nombre: "SES.Hospedajes para el plan Básico (15 € al mes)",
    partida: {
      concepto: "Alta masiva de viajeros (SES.Hospedajes) con correos automáticos",
      cantidad: 1,
      precioCent: euros(15),
      periodicidad: "mensual",
    },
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
    nombre: "RuralProp · presupuesto (alta + plan Básico)",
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
]

export function plantillaSerie(id: string): PlantillaSerie | null {
  return PLANTILLAS_SERIE.find((p) => p.id === id) ?? null
}

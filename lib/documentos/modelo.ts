/**
 * Modelo de los documentos del generador (presupuestos, contratos y contratos de
 * encargo del tratamiento): tipos, importes, variables, estados y plazos de
 * conservación. Todo puro (sin base de datos ni Next) para poder probarlo.
 *
 * Los importes se guardan siempre en CÉNTIMOS (enteros): con decimales de coma
 * flotante las sumas acaban con un céntimo de más o de menos.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */

// ── Tipos de documento y servicios ─────────────────────────────────────────

export const TIPOS_DOCUMENTO = ["presupuesto", "contrato", "encargo_tratamiento"] as const
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number]

export const NOMBRE_TIPO: Record<TipoDocumento, string> = {
  presupuesto: "Presupuesto",
  contrato: "Contrato",
  encargo_tratamiento: "Contrato de encargo del tratamiento",
}

/** Letra del número visible: P-2026-0007, C-2026-0008, E-2026-0009. */
const PREFIJO: Record<TipoDocumento, string> = { presupuesto: "P", contrato: "C", encargo_tratamiento: "E" }

export const SERVICIOS = ["autoclinic", "facturia", "ruralprop", "diseno_web", "otro"] as const
export type Servicio = (typeof SERVICIOS)[number]

export const NOMBRE_SERVICIO: Record<Servicio, string> = {
  autoclinic: "AutoClinic",
  facturia: "FacturIA",
  ruralprop: "RuralProp",
  diseno_web: "Diseño web a medida",
  otro: "Otro",
}

export function esTipo(texto: string): texto is TipoDocumento {
  return (TIPOS_DOCUMENTO as readonly string[]).includes(texto)
}

export function esServicio(texto: string): texto is Servicio {
  return (SERVICIOS as readonly string[]).includes(texto)
}

/** «P-2026-0007»: letra del tipo, año (de Madrid) y número de la secuencia común. */
export function formatearNumero(tipo: TipoDocumento, anio: number, secuencia: number): string {
  return `${PREFIJO[tipo]}-${anio}-${String(secuencia).padStart(4, "0")}`
}

// ── Contenido de una versión ───────────────────────────────────────────────

export const PERIODICIDADES = ["unico", "mensual", "anual"] as const
export type Periodicidad = (typeof PERIODICIDADES)[number]

export const NOMBRE_PERIODICIDAD: Record<Periodicidad, string> = {
  unico: "Pago único",
  mensual: "Al mes",
  anual: "Al año",
}

/** «€/mes» y «€/año» para los resúmenes; el pago único no lleva coletilla. */
export const SUFIJO_PERIODICIDAD: Record<Periodicidad, string> = {
  unico: "",
  mensual: " al mes",
  anual: " al año",
}

export type Partida = {
  concepto: string
  cantidad: number
  /** Precio de una unidad, sin IVA, en céntimos. */
  precioCent: number
  periodicidad: Periodicidad
  /**
   * Lo que valdría una unidad si lo incluido se contratara por separado (sin IVA,
   * en céntimos). Solo informativo: sirve para enseñar «valor X € → tu cuota Y €».
   * Sin él, la partida no presume de nada.
   */
  valorCent?: number
}

/** Una cláusula elegida: la versión CONCRETA (una validada ya no cambia). */
export type ClausulaElegida = { id: string; codigo: string; version: number }

export type Contenido = {
  titulo: string
  clausulas: ClausulaElegida[]
  /** Variables que rellenan las personas. Las automáticas (cliente, fecha…) no se guardan. */
  variables: Record<string, string>
  partidas: Partida[]
  notas: string
  /** IVA que se suma a los importes, en porcentaje entero (0 = sin IVA). */
  ivaPct: number
}

export const CONTENIDO_VACIO: Contenido = {
  titulo: "",
  clausulas: [],
  variables: {},
  partidas: [],
  notas: "",
  ivaPct: 21,
}

/** JSON con las claves ordenadas: `jsonb` de Postgres devuelve las claves en otro orden. */
function canonico(valor: unknown): string {
  return JSON.stringify(valor, (_clave, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v
  )
}

/** Si dos contenidos son el mismo, da igual el orden en que traigan sus claves. */
export function contenidosIguales(a: Contenido, b: Contenido): boolean {
  return canonico(a) === canonico(b)
}

export const MAX_PARTIDAS = 12
export const MAX_CANTIDAD = 9999
export const MAX_PRECIO_CENT = 100_000_000 // 1.000.000,00 €

// ── Importes ───────────────────────────────────────────────────────────────

/**
 * «750», «750,5», «750.50», «1.234,56» o «1234.56 €» → céntimos. Devuelve null
 * si no es un importe. El último separador es el decimal, salvo que todos los
 * separadores sean de miles («1.234», «1.000.000»: grupos de tres cifras).
 */
export function eurosACentimos(texto: string): number | null {
  const t = texto.replace(/[€\s]/g, "")
  if (!t) return null
  const MILES = /^\d{1,3}([.,]\d{3})+$/
  const separador = MILES.test(t) ? -1 : Math.max(t.lastIndexOf(","), t.lastIndexOf("."))
  const enteroBruto = separador >= 0 ? t.slice(0, separador) : t
  // Un separador dentro de la parte entera solo vale si agrupa de tres en tres.
  if (/[.,]/.test(enteroBruto) && !MILES.test(enteroBruto)) return null
  const entero = enteroBruto.replace(/[.,]/g, "")
  const decimal = separador >= 0 ? t.slice(separador + 1) : ""
  if (!/^\d+$/.test(entero) || !/^\d{0,2}$/.test(decimal)) return null
  const cent = Number(`${entero}${decimal.padEnd(2, "0")}`)
  return Number.isSafeInteger(cent) ? cent : null
}

/** 95000 → «950,00»: para escribirlo en un campo y que `eurosACentimos` lo lea igual. */
export function centimosAEuros(centimos: number): string {
  const abs = Math.abs(Math.round(centimos))
  return `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`
}

/** 123456 → «1.234,56 €». Siempre con punto de miles y coma decimal. */
export function formatearEuros(centimos: number): string {
  const negativo = centimos < 0
  const abs = Math.abs(Math.round(centimos))
  const entero = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  const dec = String(abs % 100).padStart(2, "0")
  return `${negativo ? "-" : ""}${entero},${dec} €`
}

export function importeDePartida(p: Partida): number {
  return p.cantidad * p.precioCent
}

export type Totales = {
  unicoBase: number
  unicoIva: number
  unicoTotal: number
  mensualBase: number
  mensualIva: number
  mensualTotal: number
  anualBase: number
  anualIva: number
  anualTotal: number
}

/** Bases, IVA y totales de los pagos únicos, los mensuales y los anuales, por separado. */
export function totales(partidas: Partida[], ivaPct: number): Totales {
  const suma = (p: Periodicidad) =>
    partidas.filter((x) => x.periodicidad === p).reduce((a, x) => a + importeDePartida(x), 0)
  const iva = (base: number) => Math.round((base * ivaPct) / 100)
  const unicoBase = suma("unico")
  const mensualBase = suma("mensual")
  const anualBase = suma("anual")
  return {
    unicoBase,
    unicoIva: iva(unicoBase),
    unicoTotal: unicoBase + iva(unicoBase),
    mensualBase,
    mensualIva: iva(mensualBase),
    mensualTotal: mensualBase + iva(mensualBase),
    anualBase,
    anualIva: iva(anualBase),
    anualTotal: anualBase + iva(anualBase),
  }
}

/** Cómo se llama cada bloque de totales y cada línea del resumen. */
export const ROTULOS_PERIODICIDAD: Record<Periodicidad, { resumen: string; base: string; total: string }> = {
  unico: { resumen: "Pago único", base: "Pago único, sin IVA", total: "Total pago único" },
  mensual: { resumen: "Cuota mensual", base: "Cuota mensual, sin IVA", total: "Total al mes" },
  anual: { resumen: "Cuota anual", base: "Cuota anual, sin IVA", total: "Total al año" },
}

export type BloqueTotales = { periodicidad: Periodicidad; base: number; iva: number; total: number }

/** Los bloques de totales que hay que pintar (solo las periodicidades con partidas), en orden. */
export function bloquesDeTotales(partidas: Partida[], ivaPct: number): BloqueTotales[] {
  const t = totales(partidas, ivaPct)
  const de: Record<Periodicidad, BloqueTotales> = {
    unico: { periodicidad: "unico", base: t.unicoBase, iva: t.unicoIva, total: t.unicoTotal },
    mensual: { periodicidad: "mensual", base: t.mensualBase, iva: t.mensualIva, total: t.mensualTotal },
    anual: { periodicidad: "anual", base: t.anualBase, iva: t.anualIva, total: t.anualTotal },
  }
  return PERIODICIDADES.filter((p) => partidas.some((x) => x.periodicidad === p)).map((p) => de[p])
}

/** Una línea del resumen de arriba del documento: «Alta 850 €», «Cuota 18,75 € al mes». */
export type LineaResumen = {
  periodicidad: Periodicidad
  /** Lo que se paga, sin IVA. */
  baseCent: number
  /**
   * Lo que valdría lo incluido por separado, sin IVA. Solo se da cuando alguna
   * partida lo indica y supera a lo que se paga; si no, null.
   */
  valorCent: number | null
}

/**
 * El resumen «cuánto se paga y cada cuánto», en el orden en que se lee
 * (alta, cuota al mes, cuota al año). Solo las periodicidades que tienen partidas.
 */
export function resumenDeImportes(partidas: Partida[]): LineaResumen[] {
  return PERIODICIDADES.flatMap((per) => {
    const de = partidas.filter((p) => p.periodicidad === per)
    if (de.length === 0) return []
    const baseCent = de.reduce((a, p) => a + importeDePartida(p), 0)
    const conValor = de.some((p) => p.valorCent !== undefined)
    const valor = de.reduce((a, p) => a + p.cantidad * (p.valorCent ?? p.precioCent), 0)
    return [{ periodicidad: per, baseCent, valorCent: conValor && valor > baseCent ? valor : null }]
  })
}

// ── Variables ──────────────────────────────────────────────────────────────

/**
 * Variables que rellena el servidor al montar el documento, con datos de la base
 * o del entorno. La IA nunca las ve: se insertan al final, al montar el PDF.
 */
export const VARIABLES_AUTOMATICAS = [
  "cliente_nombre",
  "cliente_nif",
  "cliente_domicilio",
  "cliente_representante",
  "cliente_cargo",
  "cliente_dato_actividad",
  "numero",
  "fecha",
  "servicio",
  "propus_nombre",
  "propus_identificacion",
  "propus_domicilio",
  "propus_correo",
  "propus_representante",
  "propus_cargo",
] as const

export function esVariableAutomatica(nombre: string): boolean {
  return (VARIABLES_AUTOMATICAS as readonly string[]).includes(nombre)
}

/**
 * Las cláusulas con código ANX-xx son anexos: no se numeran con las demás y van
 * al final del documento, detrás de las firmas.
 */
export function esAnexo(codigo: string): boolean {
  return codigo.startsWith("ANX-")
}

/** De todas las variables que piden los textos, las que tiene que escribir una persona. */
export function variablesManuales(nombres: string[]): string[] {
  return nombres.filter((n) => !esVariableAutomatica(n))
}

/**
 * Sustituye `{{nombre}}` por su valor. Las que no tienen valor (o lo tienen
 * vacío) se dejan como están y se devuelven en `faltan`, sin repetir.
 */
export function sustituirVariables(
  texto: string,
  valores: Record<string, string>
): { texto: string; faltan: string[] } {
  const faltan: string[] = []
  const resultado = texto.replace(/\{\{\s*([a-z][a-z0-9_]{0,40})\s*\}\}/g, (original, nombre: string) => {
    const valor = valores[nombre]
    if (valor === undefined || valor.trim() === "") {
      if (!faltan.includes(nombre)) faltan.push(nombre)
      return original
    }
    return valor
  })
  return { texto: resultado, faltan }
}

// ── Estados ────────────────────────────────────────────────────────────────

export const ESTADOS_DOCUMENTO = [
  "borrador",
  "enviado",
  "aceptado",
  "firmado",
  "rechazado",
  "caducado",
  "anulado",
] as const
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number]

export const NOMBRE_ESTADO_DOCUMENTO: Record<EstadoDocumento, string> = {
  borrador: "Borrador",
  enviado: "Enviado",
  aceptado: "Aceptado",
  firmado: "Firmado",
  rechazado: "Rechazado",
  caducado: "Caducado",
  anulado: "Anulado",
}

/**
 * A qué estados se puede pasar desde cada uno. Un presupuesto se acepta; un
 * contrato se firma. Solo el borrador se edita: lo enviado ya no cambia (si
 * hay que cambiarlo, se anula y se hace otro).
 */
export function transicionesDe(tipo: TipoDocumento, estado: EstadoDocumento): EstadoDocumento[] {
  const final: EstadoDocumento = tipo === "presupuesto" ? "aceptado" : "firmado"
  switch (estado) {
    case "borrador":
      return ["enviado", "anulado"]
    case "enviado":
      return [final, "rechazado", "caducado", "anulado"]
    case "aceptado":
    case "firmado":
      return ["anulado"]
    default:
      return []
  }
}

export function esEstado(texto: string): texto is EstadoDocumento {
  return (ESTADOS_DOCUMENTO as readonly string[]).includes(texto)
}

// ── Conservación ───────────────────────────────────────────────────────────

/** Suma años, meses o días a una fecha «AAAA-MM-DD» (en UTC, sin horas de por medio). */
export function sumarAFecha(fecha: string, suma: { anios?: number; meses?: number; dias?: number }): string {
  const [a, m, d] = fecha.split("-").map(Number)
  const f = new Date(Date.UTC(a + (suma.anios ?? 0), m - 1 + (suma.meses ?? 0), d + (suma.dias ?? 0)))
  // Si el día no existe en el mes de llegada (29-feb, 31…), Date lo desborda al mes siguiente: se recorta.
  if (suma.anios !== undefined || suma.meses !== undefined) {
    const mesEsperado = (((m - 1 + (suma.meses ?? 0) + 12 * (suma.anios ?? 0)) % 12) + 12) % 12
    if (f.getUTCMonth() !== mesEsperado) f.setUTCDate(0)
  }
  return f.toISOString().slice(0, 10)
}

/**
 * Hasta cuándo conservar un documento, según el plazo del playbook legal: 6 años
 * lo aceptado o firmado (Código de Comercio, art. 30), 12 meses los presupuestos
 * y contratos que no llegaron a nada y 30 días los borradores. Solo se CALCULA:
 * el generador no borra nada solo hasta que los asesores confirmen los plazos.
 */
export function conservarHasta(estado: EstadoDocumento, desde: string): string {
  if (estado === "borrador") return sumarAFecha(desde, { dias: 30 })
  if (estado === "aceptado" || estado === "firmado") return sumarAFecha(desde, { anios: 6 })
  return sumarAFecha(desde, { meses: 12 })
}

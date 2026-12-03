/**
 * Lectura y validación de las cláusulas de la biblioteca del generador de
 * contratos. Funciones puras (sin base de datos ni Next), como las de clientes.
 *
 * Una cláusula tiene un CÓDIGO (`RESP-01`, `PAG-02`…, el del playbook legal) y
 * versiones. Cada cambio de texto es una versión nueva; una versión validada
 * por el asesor ya no se toca. El texto vive solo en la base: este repositorio
 * es público.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
export type Leer = (campo: string) => string

export const ESTADOS_CLAUSULA = ["borrador", "validada", "retirada"] as const
export type EstadoClausula = (typeof ESTADOS_CLAUSULA)[number]

export const NOMBRE_ESTADO_CLAUSULA: Record<EstadoClausula, string> = {
  borrador: "Borrador",
  validada: "Validada",
  retirada: "Retirada",
}

export const MAX_TITULO = 200
export const MAX_TEXTO = 12000

/** Campos del formulario de una cláusula (alta y edición), más quién lo hace. */
export const CAMPOS_CLAUSULA = ["codigo", "titulo", "texto", "hecho_por"] as const
export type ValoresClausula = Partial<Record<(typeof CAMPOS_CLAUSULA)[number], string>>

export type DatosClausula = { codigo: string; titulo: string; texto: string }
export type ErrorClausula = { ok: false; error: string }

/** Mayúsculas y sin espacios: « resp-01 » → «RESP-01». */
export function normalizarCodigo(texto: string): string {
  return texto.replace(/\s/g, "").toUpperCase()
}

/** Dos a cinco letras, un guion y dos cifras (igual que el `check` de la tabla). */
export function codigoValido(codigo: string): boolean {
  return /^[A-Z]{2,5}-[0-9]{2}$/.test(codigo)
}

/**
 * Variables que el texto pide rellenar al montar un documento: `{{plazo_dias}}`.
 * Minúsculas, cifras y guion bajo. En orden de aparición y sin repetir.
 */
export function extraerVariables(texto: string): string[] {
  const nombres: string[] = []
  for (const m of texto.matchAll(/\{\{\s*([a-z][a-z0-9_]{0,40})\s*\}\}/g)) {
    if (!nombres.includes(m[1])) nombres.push(m[1])
  }
  return nombres
}

/** Llaves sueltas que casi seguro son una variable mal escrita («{plazo}», «{{Plazo}}»). */
export function hayVariablesMalEscritas(texto: string): boolean {
  const sinBuenas = texto.replace(/\{\{\s*[a-z][a-z0-9_]{0,40}\s*\}\}/g, "")
  return /\{\{|\}\}/.test(sinBuenas)
}

/** El título y el texto, que es lo único que cambia entre versiones. */
export function leerTextoClausula(
  leer: Leer
): { ok: true; titulo: string; texto: string } | ErrorClausula {
  const titulo = leer("titulo")
  if (!titulo) return { ok: false, error: "clausula-titulo" }
  if (titulo.length > MAX_TITULO) return { ok: false, error: "clausula-largo" }
  const texto = leer("texto")
  if (texto.length > MAX_TEXTO) return { ok: false, error: "clausula-largo" }
  if (hayVariablesMalEscritas(texto)) return { ok: false, error: "clausula-variable" }
  return { ok: true, titulo, texto }
}

/** Una cláusula nueva: su código y su primer texto. */
export function leerClausula(leer: Leer): { ok: true; clausula: DatosClausula } | ErrorClausula {
  const codigo = normalizarCodigo(leer("codigo"))
  if (!codigoValido(codigo)) return { ok: false, error: "clausula-codigo" }
  const t = leerTextoClausula(leer)
  if (!t.ok) return t
  return { ok: true, clausula: { codigo, titulo: t.titulo, texto: t.texto } }
}

/** Fecha «AAAA-MM-DD» que existe de verdad (no el 31 de febrero). */
export function esFechaIso(texto: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!m) return false
  const f = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return f.getUTCFullYear() === Number(m[1]) && f.getUTCMonth() === Number(m[2]) - 1 && f.getUTCDate() === Number(m[3])
}

/**
 * Quién validó la cláusula y cuándo. Es el asesor que revisó el texto, no
 * Xexu ni Jesús (esos van en «hecho por»). La fecha no puede ser futura.
 */
export function leerValidacion(
  leer: Leer,
  hoy: string
): { ok: true; validadaPor: string; validadaEn: string } | ErrorClausula {
  const validadaPor = leer("validada_por")
  if (!validadaPor || validadaPor.length > 120) return { ok: false, error: "clausula-asesor" }
  const validadaEn = leer("validada_en")
  if (!esFechaIso(validadaEn) || validadaEn > hoy) return { ok: false, error: "clausula-fecha" }
  return { ok: true, validadaPor, validadaEn }
}

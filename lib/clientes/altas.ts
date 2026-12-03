/**
 * Altas de clientes por enlace: reglas puras (sin base de datos ni Next).
 *
 * El admin crea un enlace de un solo uso y se lo manda al cliente; el cliente rellena sus datos
 * y el admin los revisa antes de crear la ficha. Plazos (ver
 * docs/legal/conservacion-clientes-y-altas.md): el enlace caduca a los 7 días y un alta enviada
 * que nadie revisa se borra a los 30 días del envío.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import { createHash, randomBytes } from "node:crypto"
import { leerCliente, valoresDeCliente, type DatosCliente, type Leer } from "./validacion.ts"

/** Días que vale un enlace sin usar. */
export const DIAS_ENLACE = 7
/** Días que se guarda un alta enviada que nadie revisa. */
export const DIAS_REVISION = 30
const DIA_MS = 86_400_000

/** Lo que se puede escribir en la nota interna de un enlace («para Casa El Pinar»). */
export const MAX_NOTA = 80

// ── Enlace ─────────────────────────────────────────────────────────────────

/** Código del enlace: 32 bytes aleatorios (256 bits) en base64url, 43 caracteres. */
export function tokenNuevo(): string {
  return randomBytes(32).toString("base64url")
}

export function tokenConForma(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token)
}

/** Huella del código: es lo único que se guarda (con la base no se pueden rehacer los enlaces). */
export function huellaDe(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex")
}

export function caducidad(creadoEn: Date): Date {
  return new Date(creadoEn.getTime() + DIAS_ENLACE * DIA_MS)
}

/** Día en que se borra sola un alta enviada que nadie ha revisado. */
export function seBorraEl(enviadoEn: Date): Date {
  return new Date(enviadoEn.getTime() + DIAS_REVISION * DIA_MS)
}

/** Nota interna del enlace: recortada y con tope. */
export function leerNota(texto: string): { ok: true; nota: string } | { ok: false; error: string } {
  const nota = texto.trim().replace(/\s+/g, " ")
  return nota.length > MAX_NOTA ? { ok: false, error: "alta-nota-larga" } : { ok: true, nota }
}

// ── Datos que rellena el cliente ───────────────────────────────────────────

/** Los campos de la ficha de cliente menos las notas internas y quién hace el cambio. */
export const CAMPOS_ALTA = [
  "tipo_persona",
  "nombre_fiscal",
  "nombre_comercial",
  "nif",
  "direccion",
  "codigo_postal",
  "municipio",
  "provincia",
  "pais",
  "email",
  "telefono",
  "representante",
  "cargo_representante",
  "actividad_economica",
  "dato_actividad",
] as const

export type ValoresAlta = Partial<Record<(typeof CAMPOS_ALTA)[number], string>>

/** Solo los campos del alta, a partir de unos datos de cliente ya validados. */
export function valoresAlta(c: DatosCliente): ValoresAlta {
  const todos = valoresDeCliente(c)
  const v: ValoresAlta = {}
  for (const campo of CAMPOS_ALTA) v[campo] = todos[campo] ?? ""
  return v
}

/**
 * Lee el formulario del cliente con las MISMAS reglas que la ficha del admin (NIF con su control,
 * declaración de actividad, longitudes). Las notas internas nunca vienen del cliente.
 */
export function leerAlta(leer: Leer): { ok: true; valores: ValoresAlta } | { ok: false; error: string } {
  const r = leerCliente((campo) => (campo === "notas" ? "" : leer(campo)))
  return r.ok ? { ok: true, valores: valoresAlta(r.cliente) } : r
}

/** Lo escrito, para volver a pintarlo si algo no pasa la validación. */
export function valoresEscritosAlta(leer: Leer): ValoresAlta {
  const v: ValoresAlta = {}
  for (const campo of CAMPOS_ALTA) v[campo] = leer(campo).slice(0, 2000)
  return v
}

/** Lo guardado en la base (jsonb), leído con cuidado: solo los campos conocidos y como texto. */
export function valoresGuardados(datos: unknown): ValoresAlta {
  const v: ValoresAlta = {}
  if (typeof datos !== "object" || datos === null) return v
  for (const campo of CAMPOS_ALTA) {
    const x = (datos as Record<string, unknown>)[campo]
    if (typeof x === "string") v[campo] = x
  }
  return v
}

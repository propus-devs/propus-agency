/**
 * Validación de los ficheros que se archivan por cliente (contratos firmados,
 * facturas, otros). Funciones puras: se comprueba el TIPO REAL por los primeros
 * bytes del fichero, no por la extensión ni por lo que diga el navegador.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
export const TIPOS_ARCHIVO = ["pdf_generado", "pdf_firmado", "factura", "otro"] as const
export type TipoArchivo = (typeof TIPOS_ARCHIVO)[number]

/** Los que se pueden subir a mano (el PDF generado lo archiva el propio generador). */
export const TIPOS_SUBIDA = ["pdf_firmado", "factura", "otro"] as const

export const NOMBRE_TIPO_ARCHIVO: Record<TipoArchivo, string> = {
  pdf_generado: "PDF generado",
  pdf_firmado: "Contrato firmado",
  factura: "Factura",
  otro: "Otro",
}

/** Igual que el `check` de la tabla `archivos`. */
export const MAX_BYTES = 10 * 1024 * 1024

export type MimePermitido = "application/pdf" | "image/png" | "image/jpeg"

const EXTENSION: Record<MimePermitido, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
}

export function esTipoSubida(texto: string): texto is (typeof TIPOS_SUBIDA)[number] {
  return (TIPOS_SUBIDA as readonly string[]).includes(texto)
}

/** El tipo de un fichero por sus primeros bytes, o null si no es PDF, PNG ni JPEG. */
export function detectarMime(bytes: Uint8Array): MimePermitido | null {
  const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b)
  if (empieza(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf" // %PDF-
  if (empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png"
  if (empieza(0xff, 0xd8, 0xff)) return "image/jpeg"
  return null
}

/**
 * Nombre seguro para guardar y descargar: sin rutas, sin caracteres de control ni
 * de los que dan problemas en un sistema de ficheros, con la extensión que
 * corresponde al tipo REAL y de un largo razonable.
 */
export function limpiarNombre(nombre: string, mime: MimePermitido): string {
  const sinRuta = nombre.split(/[\\/]/).pop() ?? ""
  const limpio = sinRuta.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").replace(/\s+/g, " ").trim()
  const extension = EXTENSION[mime]
  const sinExtension = limpio.replace(/\.(pdf|png|jpe?g)$/i, "").replace(/^\.+/, "").trim()
  const base = (sinExtension || "archivo").slice(0, 100).trim()
  return `${base}${extension}`
}

export type ArchivoValido = { mime: MimePermitido; nombre: string; bytes: number }
export type ErrorArchivo = { ok: false; error: string }

export function validarArchivo(
  nombre: string,
  contenido: Uint8Array
): ({ ok: true } & ArchivoValido) | ErrorArchivo {
  if (contenido.byteLength === 0) return { ok: false, error: "archivo-vacio" }
  if (contenido.byteLength > MAX_BYTES) return { ok: false, error: "archivo-grande" }
  const mime = detectarMime(contenido)
  if (!mime) return { ok: false, error: "archivo-tipo" }
  return { ok: true, mime, nombre: limpiarNombre(nombre, mime), bytes: contenido.byteLength }
}

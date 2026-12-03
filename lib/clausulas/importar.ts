/**
 * Lee un paquete de cláusulas escrito en markdown (como los borradores para los
 * asesores) y lo convierte en una lista para importar como borradores. Puro,
 * sin base de datos, para poder probarlo.
 *
 * Formato que entiende, una cláusula por bloque:
 *
 *     ### RESP-01 · Tope de responsabilidad
 *     (líneas de comentario opcionales)
 *     ```
 *     Texto de la cláusula. Una línea en blanco separa párrafos.
 *     ```
 *
 * El separador entre código y título puede ser «·», «-», «—», «–» o «:». Lo
 * que vaya entre `*(` y `)*` en el título (notas para los asesores) se quita.
 * Lo que está fuera de los bloques ``` (notas, tablas) se ignora: solo se
 * importa el texto del bloque.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import {
  MAX_TEXTO,
  MAX_TITULO,
  codigoValido,
  hayVariablesMalEscritas,
  normalizarCodigo,
  type DatosClausula,
} from "./validacion.ts"

export const MAX_IMPORTAR = 150
/** Tope del texto pegado: holgado para un paquete de ~50 cláusulas con sus notas. */
export const MAX_PEGADO = 400_000

export type MotivoImportacion = "codigo" | "sin-texto" | "largo" | "variable" | "repetido" | "demasiadas"

export type ErrorImportacion = { codigo: string; motivo: MotivoImportacion }

export const NOMBRE_MOTIVO: Record<MotivoImportacion, string> = {
  codigo: "el código no es como RESP-01",
  "sin-texto": "no tiene un bloque de texto entre ``` debajo del título",
  largo: "el título o el texto es demasiado largo",
  variable: "tiene una variable mal escrita (se escriben {{asi}})",
  repetido: "el código sale más de una vez",
  demasiadas: "hay demasiadas cláusulas en un solo pegado",
}

// Acepta códigos de más o menos letras para poder AVISAR de que no valen, en vez de saltarlos callando.
const TITULO = /^#{2,4}\s+([A-Za-z]{1,10}\s*-\s*\d{1,3})\s*(?:·|-|—|–|:)\s*(.+?)\s*$/
const VALLA = /^\s*```/

/** «Garantía de 30 días *(nueva; decidida…)*» → «Garantía de 30 días». */
function limpiarTitulo(titulo: string): string {
  return titulo
    .replace(/\*\(.*?\)\*/g, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

export function leerPaquete(texto: string): { clausulas: DatosClausula[]; errores: ErrorImportacion[] } {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n")
  const clausulas: DatosClausula[] = []
  const errores: ErrorImportacion[] = []
  const vistos = new Set<string>()

  let actual: { codigo: string; titulo: string } | null = null
  let dentro = false
  let cuerpo: string[] = []

  const cerrarSinTexto = () => {
    if (actual) errores.push({ codigo: actual.codigo, motivo: "sin-texto" })
    actual = null
  }

  for (const linea of lineas) {
    if (dentro) {
      if (VALLA.test(linea)) {
        dentro = false
        const c = actual as { codigo: string; titulo: string } | null
        actual = null
        if (!c) continue
        const textoClausula = cuerpo.join("\n").trim()
        if (!textoClausula) errores.push({ codigo: c.codigo, motivo: "sin-texto" })
        else if (c.titulo.length > MAX_TITULO || textoClausula.length > MAX_TEXTO)
          errores.push({ codigo: c.codigo, motivo: "largo" })
        else if (hayVariablesMalEscritas(textoClausula)) errores.push({ codigo: c.codigo, motivo: "variable" })
        else if (vistos.has(c.codigo)) errores.push({ codigo: c.codigo, motivo: "repetido" })
        else {
          vistos.add(c.codigo)
          clausulas.push({ codigo: c.codigo, titulo: c.titulo, texto: textoClausula })
        }
      } else {
        cuerpo.push(linea)
      }
      continue
    }

    const m = TITULO.exec(linea)
    if (m) {
      cerrarSinTexto()
      const codigo = normalizarCodigo(m[1])
      const titulo = limpiarTitulo(m[2])
      if (!codigoValido(codigo) || !titulo) {
        errores.push({ codigo, motivo: "codigo" })
        continue
      }
      actual = { codigo, titulo }
      continue
    }

    // Un bloque ``` solo cuenta si va debajo de un título de cláusula; los demás se saltan enteros.
    if (VALLA.test(linea)) {
      dentro = true
      cuerpo = []
    } else if (/^#{1,4}\s/.test(linea)) {
      // Un título que no es de cláusula (una sección) cierra la que estaba abierta.
      cerrarSinTexto()
    }
  }
  if (actual) cerrarSinTexto()

  if (clausulas.length > MAX_IMPORTAR) {
    return { clausulas: [], errores: [...errores, { codigo: "", motivo: "demasiadas" }] }
  }
  return { clausulas, errores }
}

/**
 * Datos mínimos para la IA del generador de contratos. Todo puro (sin red ni
 * base de datos), para poder probar la garantía que importa:
 *
 *   LA IA NUNCA VE los datos del cliente (nombre, NIF, domicilio, contacto).
 *
 * Motivo: todavía no hay acuerdo de tratamiento de datos con el proveedor de IA
 * a nombre de Iberium. Los datos del cliente se insertan en el servidor al montar
 * el PDF, no antes. Aquí hay dos defensas:
 *  1. lo que se manda se construye SOLO con campos permitidos (códigos y títulos
 *     de cláusula, importes, valores de variables, las indicaciones de quien
 *     escribe), nunca con el cliente;
 *  2. lo que escribe una persona (indicaciones, notas, conceptos) se limpia: los
 *     datos del cliente que ya conocemos se cambian por «[CLIENTE]», y si queda algo
 *     con pinta de dato personal (correo, teléfono, NIF) no se manda y se avisa.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import {
  NOMBRE_PERIODICIDAD,
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  formatearEuros,
  type Contenido,
  type Servicio,
  type TipoDocumento,
} from "../documentos/modelo.ts"
import type { DatosCliente as DatosClienteMontaje, DatosPropus } from "../documentos/montaje.ts"

/** Lo que sabemos del cliente y no debe llegar a la IA. */
export type DatosDelCliente = {
  nombreFiscal: string
  nombreComercial: string
  nif: string
  direccion: string
  codigoPostal: string
  municipio: string
  email: string
  telefono: string
  representante: string
}

export const MARCA_CLIENTE = "[CLIENTE]"

/**
 * Cliente y emisor «anónimos»: con estos se monta el texto que se manda a revisar,
 * en lugar de los datos reales. Así las cláusulas que dicen «{{cliente_nombre}}»
 * salen como «[CLIENTE]» y nunca llevan el nombre, el NIF ni el domicilio.
 */
export const CLIENTE_ANONIMO: DatosClienteMontaje = {
  nombreFiscal: MARCA_CLIENTE,
  nif: "[NIF DEL CLIENTE]",
  direccion: "[DOMICILIO DEL CLIENTE]",
  codigoPostal: "",
  municipio: "",
  provincia: "",
  pais: "",
  representante: "[REPRESENTANTE DEL CLIENTE]",
  cargoRepresentante: "",
}

export const PROPUS_ANONIMO: DatosPropus = { nombre: "[PROPUS]", identificacion: "", domicilio: "", correo: "" }

/** Minúsculas, sin tildes y con los espacios juntos: para comparar sin que importen. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "")
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Los textos del cliente que se buscan y se cambian por la marca. Se descartan
 * los muy cortos («SL», «2») porque taparían media frase sin proteger nada.
 */
function cadenasDelCliente(c: DatosDelCliente): string[] {
  const candidatas = [
    c.nombreFiscal,
    c.nombreComercial,
    c.representante,
    c.direccion,
    c.municipio,
    c.email,
    c.telefono,
    c.nif,
  ]
  const unicas = new Set<string>()
  for (const t of candidatas) {
    const limpio = t.trim()
    if (limpio.length >= 4) unicas.add(limpio)
  }
  // Primero las largas: «Clínica Ejemplo, S.L.» antes que «Ejemplo».
  return [...unicas].sort((a, b) => b.length - a.length)
}

/**
 * Cambia por «[CLIENTE]» los datos conocidos del cliente que aparezcan en el
 * texto (sin importar mayúsculas ni tildes). También el NIF escrito con guiones
 * o espacios, y el teléfono escrito con espacios o puntos.
 */
export function quitarDatosDelCliente(texto: string, cliente: DatosDelCliente): string {
  let resultado = texto
  for (const cadena of cadenasDelCliente(cliente)) {
    // Se busca tolerando tildes: cada letra con tilde del dato casa también con su versión sin ella.
    const patron = normalizar(cadena)
      .split("")
      .map((ch) => {
        if (ch === " ") return "\\s+"
        const variantes: Record<string, string> = {
          a: "[aáàäâ]", e: "[eéèëê]", i: "[iíìïî]", o: "[oóòöô]", u: "[uúùüû]", n: "[nñ]",
        }
        return variantes[ch] ? variantes[ch] : escaparRegex(ch)
      })
      .join("")
    resultado = resultado.replace(new RegExp(patron, "gi"), MARCA_CLIENTE)
  }
  // El NIF y el teléfono pueden venir con otros separadores que los guardados.
  const nif = cliente.nif.replace(/[\s.\-]/g, "")
  if (nif.length >= 6) {
    const separado = nif.split("").map(escaparRegex).join("[\\s.\\-]?")
    resultado = resultado.replace(new RegExp(separado, "gi"), MARCA_CLIENTE)
  }
  // El teléfono, con o sin prefijo de España («+34 600 111 222» y «600.111.222» son el mismo).
  const tel = soloDigitos(cliente.telefono)
  const variantes = new Set<string>()
  if (tel.length >= 7) variantes.add(tel)
  if (tel.startsWith("34") && tel.length === 11) variantes.add(tel.slice(2))
  for (const digitos of variantes) {
    const separado = digitos.split("").join("[\\s.\\-()]*")
    resultado = resultado.replace(new RegExp(`\\+?${separado}`, "g"), MARCA_CLIENTE)
  }
  return resultado
}

const RE_CORREO = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/
const RE_TELEFONO = /(?:\+?\d[\s.\-()]*){9,}/
const RE_NIF = /\b(?:[0-9]{8}[A-Za-z]|[XYZxyz][0-9]{7}[A-Za-z]|[ABCDEFGHJNPQRSUVWabcdefghjnpqrsuvw][0-9]{7}[0-9A-Ja-j])\b/

/** ¿Queda algo con pinta de dato personal (correo, teléfono o NIF) que no sea una marca? */
export function pareceDatoPersonal(texto: string): boolean {
  return RE_CORREO.test(texto) || RE_TELEFONO.test(texto) || RE_NIF.test(texto)
}

export type Limpieza = { ok: true; texto: string } | { ok: false; error: "ia-datos-personales" }

/** Limpia un texto escrito por una persona antes de mandarlo, o dice que no se puede. */
export function limpiarParaIA(texto: string, cliente: DatosDelCliente): Limpieza {
  const sinCliente = quitarDatosDelCliente(texto, cliente)
  if (pareceDatoPersonal(sinCliente)) return { ok: false, error: "ia-datos-personales" }
  return { ok: true, texto: sinCliente }
}

/**
 * Limpia TODO el texto libre de un documento antes de que pueda llegar a la IA:
 * título, conceptos, valores de las variables y notas. Si algo parece un dato
 * personal que no conocemos, se rechaza el conjunto y se dice dónde.
 */
export function limpiarContenido(
  c: Contenido,
  cliente: DatosDelCliente
): { ok: true; contenido: Contenido } | { ok: false; error: "ia-datos-personales"; donde: string } {
  const titulo = limpiarParaIA(c.titulo, cliente)
  if (!titulo.ok) return { ok: false, error: titulo.error, donde: "el título" }
  const notas = limpiarParaIA(c.notas, cliente)
  if (!notas.ok) return { ok: false, error: notas.error, donde: "las notas" }

  const partidas = []
  for (const p of c.partidas) {
    const concepto = limpiarParaIA(p.concepto, cliente)
    if (!concepto.ok) return { ok: false, error: concepto.error, donde: `el concepto «${p.concepto.slice(0, 30)}»` }
    partidas.push({ ...p, concepto: concepto.texto })
  }

  const variables: Record<string, string> = {}
  for (const [nombre, valor] of Object.entries(c.variables)) {
    const limpio = limpiarParaIA(valor, cliente)
    if (!limpio.ok) return { ok: false, error: limpio.error, donde: `el dato «${nombre.replace(/_/g, " ")}»` }
    variables[nombre] = limpio.texto
  }
  return { ok: true, contenido: { ...c, titulo: titulo.texto, notas: notas.texto, partidas, variables } }
}

// ── La petición ────────────────────────────────────────────────────────────

export type TareaIA = "notas" | "revision"

export const MAX_INDICACIONES = 1500

const SISTEMA = [
  "Eres un asistente de redacción para un equipo pequeño que prepara presupuestos y contratos de servicios (desarrollo web, software a medida y automatización).",
  "Reglas:",
  "1. Escribe en español de España, claro y sin jerga.",
  "2. NO inventes cláusulas legales, obligaciones, garantías, penalizaciones, plazos legales ni cifras que no estén en los datos que se te dan.",
  "3. No des asesoramiento jurídico. Si algo parece una condición legal, dilo en una línea aparte: «Esto debería ser una cláusula validada por el asesor».",
  "4. No se te dan los datos del cliente. Si hace falta nombrarlo, escribe «el cliente». No intentes adivinar quién es.",
  "5. Devuelve solo el texto pedido, sin explicaciones ni preámbulos.",
].join("\n")

const TAREA: Record<TareaIA, string> = {
  notas:
    "Redacta las NOTAS que irán al final del documento: aclaraciones del alcance, plazos y condiciones operativas. Usa SOLO lo que figura en los datos y en las indicaciones. Máximo 150 palabras, en párrafos cortos separados por una línea en blanco.",
  revision:
    "Revisa el documento y enumera posibles incoherencias: importes que no cuadran con el texto, plazos distintos entre cláusulas, referencias a algo que no existe, términos sin definir. Una línea por punto, empezando por «- ». Si no ves ninguna, responde «No veo incoherencias.». No reescribas el documento.",
}

export type EntradaIA = {
  tarea: TareaIA
  tipo: TipoDocumento
  servicio: Servicio
  contenido: Contenido
  /** Código y título de las cláusulas elegidas (NO su texto completo). */
  clausulas: { codigo: string; titulo: string }[]
  /** Lo que escribe la persona para orientar la redacción (ya limpio). */
  indicaciones: string
  /** Solo para la revisión: el documento montado SIN datos del cliente. */
  textoDelDocumento?: string
}

export type PeticionIA = { sistema: string; usuario: string }

/**
 * Construye lo que se manda a la IA. Recibe SOLO lo que se ve aquí: no hay ningún
 * parámetro con los datos del cliente, así que no puede colarlos.
 */
export function construirPeticion(e: EntradaIA): PeticionIA {
  const lineas: string[] = []
  lineas.push(`Documento: ${NOMBRE_TIPO[e.tipo]} · servicio ${NOMBRE_SERVICIO[e.servicio]}.`)
  lineas.push(`Título: ${e.contenido.titulo}`)

  if (e.clausulas.length > 0) {
    lineas.push("", "Cláusulas incluidas (solo código y título):")
    for (const c of e.clausulas) lineas.push(`- ${c.codigo}: ${c.titulo}`)
  }
  if (e.contenido.partidas.length > 0) {
    lineas.push("", `Importes (sin IVA; IVA aplicado: ${e.contenido.ivaPct} %):`)
    for (const p of e.contenido.partidas) {
      lineas.push(`- ${p.concepto}: ${p.cantidad} × ${formatearEuros(p.precioCent)} (${NOMBRE_PERIODICIDAD[p.periodicidad]})`)
    }
  }
  const variables = Object.entries(e.contenido.variables)
  if (variables.length > 0) {
    lineas.push("", "Datos acordados:")
    for (const [nombre, valor] of variables) lineas.push(`- ${nombre.replace(/_/g, " ")}: ${valor}`)
  }
  if (e.indicaciones.trim()) lineas.push("", "Indicaciones de quien prepara el documento:", e.indicaciones.trim())
  if (e.tarea === "revision" && e.textoDelDocumento) lineas.push("", "Texto completo del documento:", e.textoDelDocumento)

  lineas.push("", `Tarea: ${TAREA[e.tarea]}`)
  return { sistema: SISTEMA, usuario: lineas.join("\n") }
}

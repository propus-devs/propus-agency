/**
 * Del formulario del editor al documento montado. Todo puro (sin base de datos
 * ni Next), para probarlo:
 *  - `leerContenido`: lo que se escribe en el editor → `Contenido` validado;
 *  - `montarDocumento`: `Contenido` + textos de las cláusulas + datos del
 *    cliente y de Propus → el documento listo para pintar (vista previa y PDF);
 *  - `problemasParaEmitir`: qué impide marcar un documento como enviado.
 *
 * El texto fijo sale de cláusulas validadas por el asesor. Lo único que se
 * escribe a mano son variables, importes y notas. Los datos del cliente se
 * insertan AQUÍ, al montar: son lo último que se añade y no pasan por la IA.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import { extraerVariables } from "../clausulas/validacion.ts"
import {
  MAX_CANTIDAD,
  MAX_PARTIDAS,
  MAX_PRECIO_CENT,
  NOMBRE_SERVICIO,
  PERIODICIDADES,
  centimosAEuros,
  esAnexo,
  eurosACentimos,
  resumenDeImportes,
  sustituirVariables,
  totales,
  variablesManuales,
  type ClausulaElegida,
  type Contenido,
  type LineaResumen,
  type Partida,
  type Periodicidad,
  type Servicio,
  type Totales,
} from "./modelo.ts"

export type Leer = (campo: string) => string

/** Una cláusula de la biblioteca, con su texto, tal como se ofrece en el editor. */
export type ClausulaDisponible = {
  id: string
  codigo: string
  version: number
  titulo: string
  texto: string
  estado: "borrador" | "validada" | "retirada"
}

export const MAX_TITULO_DOC = 200
export const MAX_NOTAS = 3000
export const MAX_VALOR_VARIABLE = 500

// ── Lectura del formulario del editor ──────────────────────────────────────

/** Nombres de campo del editor (los de las partidas son `p0_concepto`, `p0_cantidad`…). */
export function nombreCampoPartida(i: number, campo: CampoPartida): string {
  return `p${i}_${campo}`
}

export function leerContenido(
  leer: Leer,
  disponibles: ClausulaDisponible[]
): { ok: true; contenido: Contenido } | { ok: false; error: string } {
  const titulo = leer("titulo")
  if (!titulo) return { ok: false, error: "doc-titulo" }
  if (titulo.length > MAX_TITULO_DOC) return { ok: false, error: "doc-largo" }
  const notas = leer("notas")
  if (notas.length > MAX_NOTAS) return { ok: false, error: "doc-largo" }

  const iva = leer("iva")
  const ivaPct = iva === "" ? 21 : /^\d{1,2}$/.test(iva) ? Number(iva) : NaN
  if (!Number.isInteger(ivaPct) || ivaPct < 0 || ivaPct > 30) return { ok: false, error: "doc-iva" }

  // Cláusulas: solo las que se ofrecen (las validadas vigentes y las que ya llevaba el documento).
  const elegidas = disponibles
    .filter((c) => leer(`clausula_${c.id}`) === "on")
    .map((c) => {
      const orden = leer(`orden_${c.id}`)
      return { c, orden: /^\d{1,3}$/.test(orden) ? Number(orden) : 999 }
    })
    .sort((a, b) => a.orden - b.orden || a.c.codigo.localeCompare(b.c.codigo))
    .map(({ c }) => c)
  const clausulas: ClausulaElegida[] = elegidas.map((c) => ({ id: c.id, codigo: c.codigo, version: c.version }))

  // Variables: las que piden los textos elegidos y no rellena el sistema.
  const nombres = variablesManuales(elegidas.flatMap((c) => extraerVariables(c.texto)))
  const variables: Record<string, string> = {}
  for (const nombre of new Set(nombres)) {
    const valor = leer(`var_${nombre}`)
    if (valor.length > MAX_VALOR_VARIABLE) return { ok: false, error: "doc-largo" }
    if (valor) variables[nombre] = valor
  }

  // Partidas: una fila vacía se ignora; una a medias es un error.
  const partidas: Partida[] = []
  for (let i = 0; i < MAX_PARTIDAS; i++) {
    const concepto = leer(nombreCampoPartida(i, "concepto"))
    const precio = leer(nombreCampoPartida(i, "precio"))
    if (!concepto && !precio) continue
    if (!concepto) return { ok: false, error: "doc-partida-concepto" }
    if (concepto.length > MAX_TITULO_DOC) return { ok: false, error: "doc-largo" }
    const precioCent = eurosACentimos(precio)
    if (precioCent === null || precioCent > MAX_PRECIO_CENT) return { ok: false, error: "doc-partida-precio" }
    const cantidadTexto = leer(nombreCampoPartida(i, "cantidad")) || "1"
    const cantidad = /^\d{1,4}$/.test(cantidadTexto) ? Number(cantidadTexto) : 0
    if (cantidad < 1 || cantidad > MAX_CANTIDAD) return { ok: false, error: "doc-partida-cantidad" }
    const per = leer(nombreCampoPartida(i, "periodicidad"))
    const periodicidad: Periodicidad = (PERIODICIDADES as readonly string[]).includes(per)
      ? (per as Periodicidad)
      : "unico"
    // «Valor por separado»: opcional; si se escribe, tiene que ser un importe.
    const valorTexto = leer(nombreCampoPartida(i, "valor"))
    const valorCent = valorTexto ? eurosACentimos(valorTexto) : undefined
    if (valorCent === null || (valorCent !== undefined && valorCent > MAX_PRECIO_CENT)) {
      return { ok: false, error: "doc-partida-valor" }
    }
    partidas.push(
      valorCent ? { concepto, cantidad, precioCent, periodicidad, valorCent } : { concepto, cantidad, precioCent, periodicidad }
    )
  }

  return { ok: true, contenido: { titulo, clausulas, variables, partidas, notas, ivaPct } }
}

/**
 * El contenido guardado, con los nombres de campo del editor: es lo que lo
 * rellena al abrir un documento y lo que vuelve a pintarse si el servidor
 * rechaza un guardado. Hace pareja con `leerContenido`.
 */
export function valoresDeContenido(c: Contenido): Record<string, string> {
  const valores: Record<string, string> = { titulo: c.titulo, iva: String(c.ivaPct), notas: c.notas }
  c.clausulas.forEach((cl, i) => {
    valores[`clausula_${cl.id}`] = "on"
    valores[`orden_${cl.id}`] = String(i + 1)
  })
  for (const [nombre, valor] of Object.entries(c.variables)) valores[`var_${nombre}`] = valor
  c.partidas.forEach((p, i) => {
    for (const [campo, valor] of Object.entries(valoresDePartida(p))) {
      valores[nombreCampoPartida(i, campo as CampoPartida)] = valor
    }
  })
  return valores
}

export type CampoPartida = "concepto" | "cantidad" | "precio" | "periodicidad" | "valor"

/** Una partida como se escribe en una fila del editor (también lo que rellena el catálogo). */
export function valoresDePartida(p: Partida): Record<CampoPartida, string> {
  return {
    concepto: p.concepto,
    cantidad: String(p.cantidad),
    precio: centimosAEuros(p.precioCent),
    periodicidad: p.periodicidad,
    valor: p.valorCent ? centimosAEuros(p.valorCent) : "",
  }
}

// ── Montaje ────────────────────────────────────────────────────────────────

export type DatosCliente = {
  nombreFiscal: string
  nif: string
  direccion: string
  codigoPostal: string
  municipio: string
  provincia: string
  pais: string
  representante: string
  cargoRepresentante: string
  /** Opcionales para que los datos de prueba y los anónimos de la IA no tengan que llevarlos. */
  tipoPersona?: "sociedad" | "persona_fisica"
  /** El dato objetivo que respalda su actividad (CIF, registro turístico, colegiación…). */
  datoActividad?: string
}

export type DatosPropus = {
  nombre: string
  identificacion: string
  domicilio: string
  correo: string
  /** Quién firma por Propus y con qué cargo (EMPRESA_REPRESENTANTE y EMPRESA_CARGO). */
  representante?: string
  cargo?: string
}

export type BloqueClausula = {
  /** Número de orden dentro del documento: 1, 2, 3… (los anexos se cuentan aparte). */
  numero: number
  codigo: string
  version: number
  titulo: string
  parrafos: string[]
}

export type DocumentoMontado = {
  titulo: string
  numero: string
  fecha: string
  cliente: DatosCliente
  propus: DatosPropus
  /** Las cláusulas del cuerpo, numeradas. */
  clausulas: BloqueClausula[]
  /** Los anexos (códigos ANX-xx): van detrás de las firmas. */
  anexos: BloqueClausula[]
  partidas: Partida[]
  totales: Totales
  /** «Alta X € · Cuota Y € al mes», con el valor por separado si lo hay. */
  resumen: LineaResumen[]
  ivaPct: number
  notas: string[]
  /** Variables sin valor, de todas las cláusulas y sin repetir. */
  faltan: string[]
}

/** Para comparar nombres sin que importen tildes, mayúsculas ni espacios. */
function normalizarNombre(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

/**
 * «Representado por X (cargo)», o "" si no procede: una persona física que se
 * representa a sí misma (o que tiene escrito su propio nombre) no lo lleva.
 */
export function representacionCliente(c: DatosCliente): string {
  if (!c.representante.trim()) return ""
  if (c.tipoPersona === "persona_fisica") return ""
  if (normalizarNombre(c.representante) === normalizarNombre(c.nombreFiscal)) return ""
  return `Representado por ${c.representante}${c.cargoRepresentante ? ` (${c.cargoRepresentante})` : ""}`
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]

/** «2026-11-25» → «25 de noviembre de 2026». */
export function fechaEnLetras(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  return `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}`
}

/** «Calle Mayor 1, 22300 Barbastro (Huesca), España», sin dejar comas colgando. */
export function domicilioEnUnaLinea(c: DatosCliente): string {
  const localidad = [c.codigoPostal, c.municipio].filter(Boolean).join(" ")
  const provincia = c.provincia && c.provincia !== c.municipio ? `(${c.provincia})` : ""
  return [c.direccion, [localidad, provincia].filter(Boolean).join(" "), c.pais].filter(Boolean).join(", ")
}

/** Párrafos separados por línea en blanco; los saltos sueltos se conservan dentro del párrafo. */
export function aParrafos(texto: string): string[] {
  return texto
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
}

/**
 * Monta el documento. Las variables automáticas (cliente, número, fecha…) mandan
 * sobre las manuales: nadie puede reescribir el nombre del cliente desde una
 * variable.
 */
export function montarDocumento(entrada: {
  contenido: Contenido
  clausulas: ClausulaDisponible[]
  numero: string
  servicio: Servicio
  fecha: string
  cliente: DatosCliente
  propus: DatosPropus
}): DocumentoMontado {
  const { contenido, cliente, propus } = entrada
  const valores: Record<string, string> = {
    ...contenido.variables,
    cliente_nombre: cliente.nombreFiscal,
    cliente_nif: cliente.nif,
    cliente_domicilio: domicilioEnUnaLinea(cliente),
    cliente_representante: cliente.representante,
    cliente_cargo: cliente.cargoRepresentante,
    cliente_dato_actividad: cliente.datoActividad ?? "",
    numero: entrada.numero,
    fecha: fechaEnLetras(entrada.fecha),
    servicio: NOMBRE_SERVICIO[entrada.servicio],
    propus_nombre: propus.nombre,
    propus_identificacion: propus.identificacion,
    propus_domicilio: propus.domicilio,
    propus_correo: propus.correo,
    propus_representante: propus.representante ?? "",
    propus_cargo: propus.cargo ?? "",
  }

  const faltan: string[] = []
  const bloques: BloqueClausula[] = []
  const anexos: BloqueClausula[] = []
  for (const elegida of contenido.clausulas) {
    const c = entrada.clausulas.find((x) => x.id === elegida.id)
    if (!c) continue
    const { texto, faltan: sinValor } = sustituirVariables(c.texto, valores)
    for (const f of sinValor) if (!faltan.includes(f)) faltan.push(f)
    const destino = esAnexo(c.codigo) ? anexos : bloques
    destino.push({
      numero: destino.length + 1,
      codigo: c.codigo,
      version: c.version,
      titulo: c.titulo,
      parrafos: aParrafos(texto),
    })
  }

  return {
    titulo: contenido.titulo,
    numero: entrada.numero,
    fecha: entrada.fecha,
    cliente,
    propus,
    clausulas: bloques,
    anexos,
    partidas: contenido.partidas,
    totales: totales(contenido.partidas, contenido.ivaPct),
    resumen: resumenDeImportes(contenido.partidas),
    ivaPct: contenido.ivaPct,
    notas: aParrafos(contenido.notas),
    faltan,
  }
}

// ── Qué impide emitir ──────────────────────────────────────────────────────

export type Problema = { codigo: string; detalle?: string }

/**
 * Lo que impide marcar el documento como enviado. Sin problemas = se puede.
 * Regla de oro del generador: nada sale con una cláusula que no esté validada.
 */
export function problemasParaEmitir(entrada: {
  tipo: "presupuesto" | "contrato" | "encargo_tratamiento"
  contenido: Contenido
  clausulas: ClausulaDisponible[]
  montado: DocumentoMontado
  propusCompleto: boolean
}): Problema[] {
  const problemas: Problema[] = []
  const { tipo, contenido } = entrada
  if (!contenido.titulo.trim()) problemas.push({ codigo: "emitir-sin-titulo" })
  if (tipo === "presupuesto" && contenido.partidas.length === 0) problemas.push({ codigo: "emitir-sin-partidas" })
  if (tipo !== "presupuesto" && contenido.clausulas.length === 0) problemas.push({ codigo: "emitir-sin-clausulas" })
  for (const elegida of contenido.clausulas) {
    const c = entrada.clausulas.find((x) => x.id === elegida.id)
    if (!c || c.estado !== "validada") {
      problemas.push({ codigo: "emitir-clausula-no-validada", detalle: elegida.codigo })
    }
  }
  if (entrada.montado.faltan.length > 0) {
    problemas.push({ codigo: "emitir-faltan-variables", detalle: entrada.montado.faltan.join(", ") })
  }
  if (!entrada.propusCompleto) problemas.push({ codigo: "emitir-faltan-datos-propus" })
  return problemas
}

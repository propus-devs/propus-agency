import "server-only"
import { obtenerCliente, type Cliente } from "@/lib/clientes/repo"
import { obtenerClausulasPorIds, ofrecibles } from "@/lib/clausulas/repo"
import {
  montarDocumento,
  problemasParaEmitir,
  type ClausulaDisponible,
  type DocumentoMontado,
  type Problema,
} from "./montaje"
import { datosPropus } from "./propus"
import {
  obtenerDocumento,
  obtenerVersion,
  type Documento,
  type VersionDocumento,
} from "./repo"

/**
 * Carga un documento con todo lo que hace falta para pintarlo, emitirlo o sacar
 * su PDF, y lo evalúa. Lo usan la pantalla, el PDF y las acciones, así que las
 * tres ven exactamente lo mismo.
 */

export type DocumentoEvaluado = {
  documento: Documento
  version: VersionDocumento
  cliente: Cliente
  /** Las cláusulas que lleva esta versión, con su estado de ahora. */
  clausulas: ClausulaDisponible[]
  montado: DocumentoMontado
  problemas: Problema[]
}

function aDisponible(c: {
  id: string
  codigo: string
  version: number
  titulo: string
  texto: string
  estado: "borrador" | "validada" | "retirada"
}): ClausulaDisponible {
  return { id: c.id, codigo: c.codigo, version: c.version, titulo: c.titulo, texto: c.texto, estado: c.estado }
}

/**
 * Evalúa una versión del documento (por defecto, la actual). `fecha` es el día
 * que figura en el PDF: el de hoy en un borrador y el del envío en lo enviado.
 */
export async function evaluarDocumento(
  id: string,
  opciones: { numeroVersion?: number; fecha: string }
): Promise<DocumentoEvaluado | null> {
  const documento = await obtenerDocumento(id)
  if (!documento) return null
  const version = await obtenerVersion(id, opciones.numeroVersion ?? documento.versionActual)
  if (!version) return null
  const cliente = await obtenerCliente(documento.clienteId)
  if (!cliente) return null

  const encontradas = await obtenerClausulasPorIds(version.contenido.clausulas.map((c) => c.id))
  const clausulas = encontradas.map(aDisponible)
  const propus = datosPropus()
  const montado = montarDocumento({
    contenido: version.contenido,
    clausulas,
    numero: documento.numero,
    servicio: documento.servicio,
    fecha: opciones.fecha,
    cliente,
    propus,
  })
  const problemas = problemasParaEmitir({
    tipo: documento.tipo,
    contenido: version.contenido,
    clausulas,
    montado,
    propusCompleto: propus.completo,
  })
  return { documento, version, cliente, clausulas, montado, problemas }
}

/**
 * Las cláusulas que se pueden elegir en el editor: por cada código, la validada
 * vigente o, si aún no hay ninguna validada, su borrador (para montar el documento
 * mientras los asesores revisan; enviarlo exige que todas estén validadas). Más
 * las que el documento ya lleva aunque hayan dejado de ofrecerse, para que no
 * desaparezcan de la lista sin que nadie lo decida.
 */
export async function clausulasParaEditor(version: VersionDocumento): Promise<ClausulaDisponible[]> {
  const [vigentesAhora, yElegidas] = await Promise.all([
    ofrecibles(),
    obtenerClausulasPorIds(version.contenido.clausulas.map((c) => c.id)),
  ])
  const porId = new Map<string, ClausulaDisponible>()
  for (const c of [...vigentesAhora, ...yElegidas]) porId.set(c.id, aDisponible(c))
  return [...porId.values()].sort((a, b) => a.codigo.localeCompare(b.codigo) || b.version - a.version)
}

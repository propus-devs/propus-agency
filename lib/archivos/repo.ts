import "server-only"
import { createHash } from "node:crypto"
import { consulta } from "@/lib/db"
import type { Autor } from "@/lib/clientes/validacion"
import type { TipoArchivo } from "./validacion"

/**
 * Archivo por cliente: los PDF generados, los contratos firmados, las facturas y
 * otros ficheros. Viven en la propia base (`bytea`, máximo 10 MB cada uno): sin
 * almacenamiento externo. Contienen datos personales y contractuales: nada de
 * esto se envía a ningún servicio externo.
 */

export type Archivo = {
  id: string
  clienteId: string
  documentoId: string | null
  versionId: string | null
  tipo: TipoArchivo
  nombre: string
  mime: string
  bytes: number
  huella: string
  subidoPor: Autor
  creadoEn: Date
  conservarHasta: string | null
}

type Fila = {
  id: string
  cliente_id: string
  documento_id: string | null
  version_id: string | null
  tipo: TipoArchivo
  nombre: string
  mime: string
  bytes: number
  huella: string
  subido_por: Autor
  creado_en: Date
  conservar_hasta: string | null
}

// Todo menos el contenido: las listas no cargan los ficheros.
const COLUMNAS = `id, cliente_id, documento_id, version_id, tipo, nombre, mime, bytes, huella, subido_por,
  creado_en, to_char(conservar_hasta, 'YYYY-MM-DD') as conservar_hasta`

function aArchivo(f: Fila): Archivo {
  return {
    id: f.id,
    clienteId: f.cliente_id,
    documentoId: f.documento_id,
    versionId: f.version_id,
    tipo: f.tipo,
    nombre: f.nombre,
    mime: f.mime,
    bytes: f.bytes,
    huella: f.huella,
    subidoPor: f.subido_por,
    creadoEn: f.creado_en,
    conservarHasta: f.conservar_hasta,
  }
}

/** Huella SHA-256 en hexadecimal: sirve para detectar duplicados y cambios. */
export function huellaDe(contenido: Uint8Array): string {
  return createHash("sha256").update(contenido).digest("hex")
}

/**
 * Archiva un fichero. Si el mismo documento ya tiene uno idéntico (misma huella y
 * mismo tipo), devuelve ese y no crea otro: así sacar el PDF dos veces no llena
 * la base de copias.
 */
export async function guardarArchivo(
  datos: {
    clienteId: string
    documentoId?: string | null
    versionId?: string | null
    tipo: TipoArchivo
    nombre: string
    mime: string
    contenido: Uint8Array
    conservarHasta?: string | null
  },
  por: Autor
): Promise<{ id: string; nuevo: boolean }> {
  const huella = huellaDe(datos.contenido)
  if (datos.documentoId) {
    const igual = await consulta<{ id: string }>(
      `select id from archivos where documento_id = $1 and huella = $2 and tipo = $3 limit 1`,
      [datos.documentoId, huella, datos.tipo]
    )
    if (igual[0]) return { id: igual[0].id, nuevo: false }
  }
  const filas = await consulta<{ id: string }>(
    `insert into archivos (cliente_id, documento_id, version_id, tipo, nombre, mime, bytes, huella, datos, subido_por, conservar_hasta)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
    [
      datos.clienteId,
      datos.documentoId ?? null,
      datos.versionId ?? null,
      datos.tipo,
      datos.nombre,
      datos.mime,
      datos.contenido.byteLength,
      huella,
      Buffer.from(datos.contenido),
      por,
      datos.conservarHasta ?? null,
    ]
  )
  return { id: filas[0].id, nuevo: true }
}

export async function listarArchivosCliente(clienteId: string): Promise<Archivo[]> {
  const filas = await consulta<Fila>(
    `select ${COLUMNAS} from archivos where cliente_id = $1 order by creado_en desc`,
    [clienteId]
  )
  return filas.map(aArchivo)
}

export async function listarArchivosDocumento(documentoId: string): Promise<Archivo[]> {
  const filas = await consulta<Fila>(
    `select ${COLUMNAS} from archivos where documento_id = $1 order by creado_en desc`,
    [documentoId]
  )
  return filas.map(aArchivo)
}

/** Un archivo con su contenido, para descargarlo. */
export async function obtenerArchivo(id: string): Promise<(Archivo & { datos: Buffer }) | null> {
  const filas = await consulta<Fila & { datos: Buffer }>(`select ${COLUMNAS}, datos from archivos where id = $1`, [id])
  return filas[0] ? { ...aArchivo(filas[0]), datos: filas[0].datos } : null
}

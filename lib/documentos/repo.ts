import "server-only"
import { consulta, transaccion, type Consulta } from "@/lib/db"
import type { Autor } from "@/lib/clientes/validacion"
import {
  CONTENIDO_VACIO,
  conservarHasta,
  contenidosIguales,
  formatearNumero,
  sumarAFecha,
  transicionesDe,
  type ClausulaElegida,
  type Contenido,
  type EstadoDocumento,
  type Servicio,
  type TipoDocumento,
} from "./modelo"

/**
 * Documentos del generador: presupuestos, contratos y contratos de encargo.
 * Reglas que se cumplen aquí y no en la pantalla:
 *  - solo se edita un borrador, y cada guardado es una versión NUEVA (las
 *    anteriores no se tocan);
 *  - quien edita dice de qué versión parte: si otra persona guardó mientras
 *    tanto, no se pisa su trabajo;
 *  - no se pasa a «enviado» con una cláusula que no esté validada, ni aunque se
 *    salte la pantalla;
 *  - las fechas de conservación solo se calculan: nada se borra solo.
 */

export type Documento = {
  id: string
  clienteId: string
  clienteNombre: string
  tipo: TipoDocumento
  servicio: Servicio
  numero: string
  titulo: string
  estado: EstadoDocumento
  versionActual: number
  validoHasta: string | null
  creadoPor: Autor
  creadoEn: Date
  actualizadoEn: Date
  enviadoEn: Date | null
  aceptadoEn: Date | null
  firmadoEn: Date | null
  conservarHasta: string | null
}

type Fila = {
  id: string
  cliente_id: string
  cliente_nombre: string
  tipo: TipoDocumento
  servicio: Servicio
  numero: string
  titulo: string
  estado: EstadoDocumento
  version_actual: number
  valido_hasta: string | null
  creado_por: Autor
  creado_en: Date
  actualizado_en: Date
  enviado_en: Date | null
  aceptado_en: Date | null
  firmado_en: Date | null
  conservar_hasta: string | null
}

// Las fechas `date` se piden ya como «AAAA-MM-DD» para que no pasen por la zona horaria.
const SELECT = `select d.id, d.cliente_id, c.nombre_fiscal as cliente_nombre, d.tipo, d.servicio, d.numero,
  d.titulo, d.estado, d.version_actual, to_char(d.valido_hasta, 'YYYY-MM-DD') as valido_hasta,
  d.creado_por, d.creado_en, d.actualizado_en, d.enviado_en, d.aceptado_en, d.firmado_en,
  to_char(d.conservar_hasta, 'YYYY-MM-DD') as conservar_hasta
  from documentos d join clientes c on c.id = d.cliente_id`

function aDocumento(f: Fila): Documento {
  return {
    id: f.id,
    clienteId: f.cliente_id,
    clienteNombre: f.cliente_nombre,
    tipo: f.tipo,
    servicio: f.servicio,
    numero: f.numero,
    titulo: f.titulo,
    estado: f.estado,
    versionActual: f.version_actual,
    validoHasta: f.valido_hasta,
    creadoPor: f.creado_por,
    creadoEn: f.creado_en,
    actualizadoEn: f.actualizado_en,
    enviadoEn: f.enviado_en,
    aceptadoEn: f.aceptado_en,
    firmadoEn: f.firmado_en,
    conservarHasta: f.conservar_hasta,
  }
}

export type Resultado = { ok: true; id: string } | { ok: false; error: string }

async function anotar(q: Consulta, documentoId: string, evento: string, detalle: string, por: Autor) {
  await q(`insert into documento_eventos (documento_id, evento, detalle, hecho_por) values ($1, $2, $3, $4)`, [
    documentoId,
    evento,
    detalle,
    por,
  ])
}

// ── Lectura ────────────────────────────────────────────────────────────────

export async function listarDocumentos(filtro: { clienteId?: string } = {}): Promise<Documento[]> {
  const filas = filtro.clienteId
    ? await consulta<Fila>(`${SELECT} where d.cliente_id = $1 order by d.creado_en desc`, [filtro.clienteId])
    : await consulta<Fila>(`${SELECT} order by d.creado_en desc limit 200`)
  return filas.map(aDocumento)
}

export async function obtenerDocumento(id: string): Promise<Documento | null> {
  const filas = await consulta<Fila>(`${SELECT} where d.id = $1`, [id])
  return filas[0] ? aDocumento(filas[0]) : null
}

export type VersionDocumento = {
  id: string
  numero: number
  contenido: Contenido
  asistidaIa: boolean
  notaCambio: string
  hechoPor: Autor
  creadoEn: Date
}

type FilaVersion = {
  id: string
  numero: number
  contenido: Partial<Contenido>
  asistida_ia: boolean
  nota_cambio: string
  hecho_por: Autor
  creado_en: Date
}

/** Un contenido guardado puede venir incompleto: se rellena con lo que falte. */
function aContenido(c: Partial<Contenido>): Contenido {
  return {
    titulo: c.titulo ?? "",
    clausulas: c.clausulas ?? [],
    variables: c.variables ?? {},
    partidas: c.partidas ?? [],
    notas: c.notas ?? "",
    ivaPct: c.ivaPct ?? CONTENIDO_VACIO.ivaPct,
  }
}

function aVersion(f: FilaVersion): VersionDocumento {
  return {
    id: f.id,
    numero: f.numero,
    contenido: aContenido(f.contenido),
    asistidaIa: f.asistida_ia,
    notaCambio: f.nota_cambio,
    hechoPor: f.hecho_por,
    creadoEn: f.creado_en,
  }
}

const COLUMNAS_VERSION = `id, numero, contenido, asistida_ia, nota_cambio, hecho_por, creado_en`

/** Todas las versiones, de la más reciente a la más antigua. */
export async function listarVersiones(documentoId: string): Promise<VersionDocumento[]> {
  const filas = await consulta<FilaVersion>(
    `select ${COLUMNAS_VERSION} from documento_versiones where documento_id = $1 order by numero desc`,
    [documentoId]
  )
  return filas.map(aVersion)
}

export async function obtenerVersion(documentoId: string, numero: number): Promise<VersionDocumento | null> {
  const filas = await consulta<FilaVersion>(
    `select ${COLUMNAS_VERSION} from documento_versiones where documento_id = $1 and numero = $2`,
    [documentoId, numero]
  )
  return filas[0] ? aVersion(filas[0]) : null
}

export type EventoDocumento = { evento: string; detalle: string; hechoPor: Autor; creadoEn: Date }

export async function listarEventos(documentoId: string): Promise<EventoDocumento[]> {
  const filas = await consulta<{ evento: string; detalle: string; hecho_por: Autor; creado_en: Date }>(
    `select evento, detalle, hecho_por, creado_en from documento_eventos
      where documento_id = $1 order by creado_en desc, id desc limit 100`,
    [documentoId]
  )
  return filas.map((f) => ({ evento: f.evento, detalle: f.detalle, hechoPor: f.hecho_por, creadoEn: f.creado_en }))
}

// ── Escritura ──────────────────────────────────────────────────────────────

/**
 * Crea un documento en borrador con su versión 1 y el número siguiente de la
 * secuencia. `hoy` y `anio` son los de Madrid (los pone quien llama).
 */
export async function crearDocumento(
  datos: {
    clienteId: string
    tipo: TipoDocumento
    servicio: Servicio
    titulo: string
    clausulas: ClausulaElegida[]
    hoy: string
    anio: number
  },
  por: Autor
): Promise<Resultado> {
  return transaccion(async (q) => {
    const cliente = await q<{ id: string }>(`select id from clientes where id = $1`, [datos.clienteId])
    if (!cliente[0]) return { ok: false, error: "cliente-no-encontrado" } as const
    const sec = await q<{ n: string }>(`select nextval('documentos_secuencia') as n`)
    const numero = formatearNumero(datos.tipo, datos.anio, Number(sec[0].n))
    const filas = await q<{ id: string }>(
      `insert into documentos (cliente_id, tipo, servicio, numero, titulo, creado_por, conservar_hasta)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [datos.clienteId, datos.tipo, datos.servicio, numero, datos.titulo, por, conservarHasta("borrador", datos.hoy)]
    )
    const id = filas[0].id
    const contenido: Contenido = { ...CONTENIDO_VACIO, titulo: datos.titulo, clausulas: datos.clausulas }
    await q(
      `insert into documento_versiones (documento_id, numero, contenido, nota_cambio, hecho_por)
       values ($1, 1, $2::jsonb, 'Versión inicial', $3)`,
      [id, JSON.stringify(contenido), por]
    )
    await anotar(q, id, "creado", numero, por)
    return { ok: true, id } as const
  })
}

/**
 * Guarda una versión nueva de un borrador. `versionBase` es la que la persona
 * tenía abierta: si ya no es la actual, otra persona guardó antes y no se pisa.
 * Si el contenido no cambia, no se crea ninguna versión.
 */
export async function guardarVersion(
  id: string,
  versionBase: number,
  contenido: Contenido,
  notaCambio: string,
  por: Autor,
  /** Si parte del texto de esta versión lo propuso la IA (queda anotado en la versión). */
  asistidaIa = false
): Promise<Resultado & { creada?: boolean }> {
  return transaccion(async (q) => {
    const docs = await q<{ estado: EstadoDocumento; version_actual: number }>(
      `select estado, version_actual from documentos where id = $1 for update`,
      [id]
    )
    const doc = docs[0]
    if (!doc) return { ok: false, error: "doc-no-encontrado" } as const
    if (doc.estado !== "borrador") return { ok: false, error: "doc-no-editable" } as const
    if (doc.version_actual !== versionBase) return { ok: false, error: "doc-version-cambiada" } as const

    const actual = await q<{ contenido: Partial<Contenido> }>(
      `select contenido from documento_versiones where documento_id = $1 and numero = $2`,
      [id, doc.version_actual]
    )
    if (actual[0] && contenidosIguales(aContenido(actual[0].contenido), contenido)) {
      return { ok: true, id, creada: false } as const
    }
    const numero = doc.version_actual + 1
    await q(
      `insert into documento_versiones (documento_id, numero, contenido, nota_cambio, hecho_por, asistida_ia)
       values ($1, $2, $3::jsonb, $4, $5, $6)`,
      [id, numero, JSON.stringify(contenido), notaCambio, por, asistidaIa]
    )
    await q(`update documentos set version_actual = $2, titulo = $3, actualizado_en = now() where id = $1`, [
      id,
      numero,
      contenido.titulo,
    ])
    await anotar(q, id, "version", `versión ${numero}${notaCambio ? `: ${notaCambio}` : ""}`, por)
    return { ok: true, id, creada: true } as const
  })
}

/**
 * Cambia el estado de un documento, si la transición está permitida. Pasar a
 * «enviado» exige que todas las cláusulas de la versión actual estén validadas
 * (se comprueba aquí, en la base, y no solo en la pantalla). `hoy` es el día de
 * Madrid.
 */
export async function cambiarEstado(
  id: string,
  nuevo: EstadoDocumento,
  por: Autor,
  hoy: string,
  detalle = ""
): Promise<Resultado> {
  return transaccion(async (q) => {
    const docs = await q<{ tipo: TipoDocumento; estado: EstadoDocumento; version_actual: number }>(
      `select tipo, estado, version_actual from documentos where id = $1 for update`,
      [id]
    )
    const doc = docs[0]
    if (!doc) return { ok: false, error: "doc-no-encontrado" } as const
    if (!transicionesDe(doc.tipo, doc.estado).includes(nuevo)) {
      return { ok: false, error: "doc-transicion" } as const
    }

    if (nuevo === "enviado") {
      const sinValidar = await q<{ codigo: string }>(
        `select coalesce(c.codigo, e->>'codigo') as codigo
           from documento_versiones v
           cross join lateral jsonb_array_elements(v.contenido->'clausulas') e
           left join clausulas c on c.id = (e->>'id')::uuid
          where v.documento_id = $1 and v.numero = $2 and (c.id is null or c.estado <> 'validada')`,
        [id, doc.version_actual]
      )
      if (sinValidar.length > 0) return { ok: false, error: "doc-clausula-no-validada" } as const
    }

    // «Firmado» tiene que poder demostrarse: hace falta el PDF firmado archivado.
    if (nuevo === "firmado") {
      const firmado = await q<{ id: string }>(
        `select id from archivos where documento_id = $1 and tipo = 'pdf_firmado' limit 1`,
        [id]
      )
      if (firmado.length === 0) return { ok: false, error: "doc-falta-firmado" } as const
    }

    const marca =
      nuevo === "enviado"
        ? "enviado_en = now(),"
        : nuevo === "aceptado"
          ? "aceptado_en = now(),"
          : nuevo === "firmado"
            ? "firmado_en = now(),"
            : ""
    const cierra = nuevo === "rechazado" || nuevo === "caducado" || nuevo === "anulado" || nuevo === "firmado" || nuevo === "aceptado"
    // Un presupuesto enviado es válido 30 días salvo que ya se hubiera fijado otra fecha.
    const valido = nuevo === "enviado" && doc.tipo === "presupuesto" ? sumarAFecha(hoy, { dias: 30 }) : null
    await q(
      `update documentos set estado = $2, ${marca}
         cerrado_en = case when $3::boolean then $4::date else cerrado_en end,
         valido_hasta = coalesce(valido_hasta, $5::date),
         conservar_hasta = greatest(conservar_hasta, $6::date),
         actualizado_en = now()
       where id = $1`,
      [id, nuevo, cierra, hoy, valido, conservarHasta(nuevo, hoy)]
    )
    await anotar(q, id, nuevo, detalle, por)
    return { ok: true, id } as const
  })
}

// ── Plantillas ─────────────────────────────────────────────────────────────

export type Plantilla = {
  id: string
  nombre: string
  tipo: TipoDocumento
  servicio: Servicio
  codigos: string[]
}

export async function listarPlantillas(): Promise<Plantilla[]> {
  const filas = await consulta<Plantilla>(
    `select id, nombre, tipo, servicio, codigos from plantillas where activa order by nombre`
  )
  return filas
}

/** Guarda las cláusulas (por código y en orden) de un documento como plantilla. */
export async function guardarPlantilla(
  datos: { nombre: string; tipo: TipoDocumento; servicio: Servicio; codigos: string[] }
): Promise<Resultado> {
  const filas = await consulta<{ id: string }>(
    `insert into plantillas (nombre, tipo, servicio, codigos) values ($1, $2, $3, $4)
     on conflict (nombre) do nothing returning id`,
    [datos.nombre, datos.tipo, datos.servicio, datos.codigos]
  )
  return filas[0] ? { ok: true, id: filas[0].id } : { ok: false, error: "plantilla-repetida" }
}

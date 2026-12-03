import "server-only"
import { consulta, transaccion, type Consulta } from "@/lib/db"
import { camposCambiados, type Autor, type DatosCliente, type TipoPersona } from "./validacion"

/**
 * Clientes del generador de contratos. Datos personales: viven solo en la base
 * (este repositorio es público) y no se envían a ningún servicio externo; la IA
 * del generador nunca los ve.
 */

export type Cliente = DatosCliente & {
  id: string
  creadoPor: Autor
  creadoEn: Date
  actualizadoEn: Date
}

type Fila = {
  id: string
  tipo_persona: TipoPersona
  nombre_fiscal: string
  nombre_comercial: string
  nif: string
  direccion: string
  codigo_postal: string
  municipio: string
  provincia: string
  pais: string
  email: string
  telefono: string
  representante: string
  cargo_representante: string
  dato_actividad: string
  notas: string
  creado_por: Autor
  creado_en: Date
  actualizado_en: Date
}

const COLUMNAS = `id, tipo_persona, nombre_fiscal, nombre_comercial, nif, direccion, codigo_postal,
  municipio, provincia, pais, email, telefono, representante, cargo_representante,
  dato_actividad, notas, creado_por, creado_en, actualizado_en`

function aCliente(f: Fila): Cliente {
  return {
    id: f.id,
    tipoPersona: f.tipo_persona,
    nombreFiscal: f.nombre_fiscal,
    nombreComercial: f.nombre_comercial,
    nif: f.nif,
    direccion: f.direccion,
    codigoPostal: f.codigo_postal,
    municipio: f.municipio,
    provincia: f.provincia,
    pais: f.pais,
    email: f.email,
    telefono: f.telefono,
    representante: f.representante,
    cargoRepresentante: f.cargo_representante,
    datoActividad: f.dato_actividad,
    notas: f.notas,
    creadoPor: f.creado_por,
    creadoEn: f.creado_en,
    actualizadoEn: f.actualizado_en,
  }
}

/** Valores en el orden de las columnas de `crearCliente` y `actualizarCliente`. */
function valores(c: DatosCliente): unknown[] {
  return [
    c.tipoPersona,
    c.nombreFiscal,
    c.nombreComercial,
    c.nif,
    c.direccion,
    c.codigoPostal,
    c.municipio,
    c.provincia,
    c.pais,
    c.email,
    c.telefono,
    c.representante,
    c.cargoRepresentante,
    c.datoActividad,
    c.notas,
  ]
}

/** Escapa `%`, `_` y `\` para que lo que se busca se tome literal en un `ilike`. */
function paraIlike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`)
}

/** Clientes por orden alfabético; con `busqueda`, los que la llevan en el nombre o el NIF. */
export async function listarClientes(busqueda = ""): Promise<Cliente[]> {
  const q = busqueda.trim().slice(0, 100)
  const filas = q
    ? await consulta<Fila>(
        `select ${COLUMNAS} from clientes
          where nombre_fiscal ilike $1 or nombre_comercial ilike $1 or nif ilike $1
          order by lower(nombre_fiscal)`,
        [`%${paraIlike(q)}%`]
      )
    : await consulta<Fila>(`select ${COLUMNAS} from clientes order by lower(nombre_fiscal)`)
  return filas.map(aCliente)
}

export async function obtenerCliente(id: string): Promise<Cliente | null> {
  const filas = await consulta<Fila>(`select ${COLUMNAS} from clientes where id = $1`, [id])
  return filas[0] ? aCliente(filas[0]) : null
}

/**
 * Crea un cliente y anota quién lo hizo. El `check` de la tabla garantiza la
 * declaración de actividad económica.
 */
export async function crearCliente(datos: DatosCliente, por: Autor): Promise<string> {
  return transaccion((q) => insertarCliente(q, datos, por))
}

/**
 * Inserta el cliente y su primer evento dentro de una transacción ya abierta (la usa también el
 * alta por enlace, que en la misma transacción borra la solicitud). `detalle` dice de dónde vino.
 */
export async function insertarCliente(q: Consulta, datos: DatosCliente, por: Autor, detalle = ""): Promise<string> {
  const filas = await q<{ id: string }>(
    `insert into clientes (
        tipo_persona, nombre_fiscal, nombre_comercial, nif, direccion, codigo_postal, municipio,
        provincia, pais, email, telefono, representante, cargo_representante, dato_actividad,
        notas, actividad_economica, creado_por
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, true, $16)
      returning id`,
    [...valores(datos), por]
  )
  const id = filas[0].id
  await q(`insert into cliente_eventos (cliente_id, evento, detalle, hecho_por) values ($1, 'creado', $2, $3)`, [
    id,
    detalle,
    por,
  ])
  return id
}

/**
 * Cambia los datos de un cliente y anota quién lo hizo y qué campos tocó.
 * Devuelve false si ya no existe; si no cambia nada, no escribe ni anota.
 */
export async function actualizarCliente(id: string, datos: DatosCliente, por: Autor): Promise<boolean> {
  return transaccion(async (q) => {
    const antes = await q<Fila>(`select ${COLUMNAS} from clientes where id = $1 for update`, [id])
    if (!antes[0]) return false
    const cambios = camposCambiados(aCliente(antes[0]), datos)
    if (cambios.length === 0) return true
    await q(
      `update clientes set
          tipo_persona = $2, nombre_fiscal = $3, nombre_comercial = $4, nif = $5, direccion = $6,
          codigo_postal = $7, municipio = $8, provincia = $9, pais = $10, email = $11,
          telefono = $12, representante = $13, cargo_representante = $14, dato_actividad = $15,
          notas = $16, actualizado_en = now()
        where id = $1`,
      [id, ...valores(datos)]
    )
    await q(
      `insert into cliente_eventos (cliente_id, evento, detalle, hecho_por) values ($1, 'modificado', $2, $3)`,
      [id, cambios.join(", "), por]
    )
    return true
  })
}

export type EventoCliente = { evento: string; detalle: string; hechoPor: Autor; creadoEn: Date }

/** Historial del cliente, del más reciente al más antiguo. */
export async function listarEventosCliente(id: string): Promise<EventoCliente[]> {
  const filas = await consulta<{ evento: string; detalle: string; hecho_por: Autor; creado_en: Date }>(
    `select evento, detalle, hecho_por, creado_en from cliente_eventos
      where cliente_id = $1 order by creado_en desc, id desc limit 50`,
    [id]
  )
  return filas.map((f) => ({
    evento: f.evento,
    detalle: f.detalle,
    hechoPor: f.hecho_por,
    creadoEn: f.creado_en,
  }))
}

/** Código de error de Postgres "unique_violation": el NIF ya está registrado. */
export function esNifRepetido(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505"
}

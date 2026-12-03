import "server-only"
import { consulta, transaccion } from "@/lib/db"
import {
  DIAS_REVISION,
  caducidad,
  huellaDe,
  tokenConForma,
  tokenNuevo,
  valoresGuardados,
  type ValoresAlta,
} from "./altas"
import { insertarCliente } from "./repo"
import type { Autor, DatosCliente } from "./validacion"

/**
 * Altas de clientes por enlace (tabla `altas_cliente`, migración 008). Datos personales: el
 * enlace sin usar se borra al caducar y el alta enviada sin revisar, a los 30 días; al aceptarla
 * pasa a `clientes` y la solicitud se borra en la misma transacción (no queda copia).
 */

export type Alta = {
  id: string
  nota: string
  creadoPor: Autor
  creadoEn: Date
  caducaEn: Date
  enviadoEn: Date | null
  /** Lo que rellenó el cliente (null mientras el enlace no se ha usado). */
  valores: ValoresAlta | null
}

type Fila = {
  id: string
  nota: string
  creado_por: Autor
  creado_en: Date
  caduca_en: Date
  enviado_en: Date | null
  datos: unknown
}

function aAlta(f: Fila): Alta {
  return {
    id: f.id,
    nota: f.nota,
    creadoPor: f.creado_por,
    creadoEn: new Date(f.creado_en),
    caducaEn: new Date(f.caduca_en),
    enviadoEn: f.enviado_en ? new Date(f.enviado_en) : null,
    valores: f.datos === null || f.datos === undefined ? null : valoresGuardados(f.datos),
  }
}

const COLUMNAS = "id, nota, creado_por, creado_en, caduca_en, enviado_en, datos"

/** Crea un enlace nuevo. Devuelve el código: es la ÚNICA vez que existe en claro. */
export async function crearEnlace(
  nota: string,
  por: Autor,
  ahora = new Date()
): Promise<{ id: string; token: string; caducaEn: Date }> {
  const token = tokenNuevo()
  const caducaEn = caducidad(ahora)
  const filas = await consulta<{ id: string }>(
    `insert into altas_cliente (huella, nota, creado_por, creado_en, caduca_en)
       values ($1, $2, $3, $4::timestamptz, $5::timestamptz) returning id`,
    [huellaDe(token), nota, por, ahora.toISOString(), caducaEn.toISOString()]
  )
  return { id: filas[0].id, token, caducaEn }
}

/** `abierto`: se puede rellenar; `usado`: ya se envió; `no-valido`: no existe o caducó. */
export type EstadoEnlace = "abierto" | "usado" | "no-valido"

export async function estadoEnlace(token: string, ahora = new Date()): Promise<EstadoEnlace> {
  if (!tokenConForma(token)) return "no-valido"
  const filas = await consulta<{ caduca_en: Date; enviado_en: Date | null }>(
    `select caduca_en, enviado_en from altas_cliente where huella = $1`,
    [huellaDe(token)]
  )
  const f = filas[0]
  if (!f) return "no-valido"
  if (f.enviado_en) return "usado"
  return new Date(f.caduca_en).getTime() > ahora.getTime() ? "abierto" : "no-valido"
}

/**
 * Guarda lo que rellenó el cliente. Una sola vez y antes de que caduque: la condición va en el
 * propio `update`, así que dos envíos a la vez no pueden pisarse. false si el enlace no sirve.
 */
export async function recibirAlta(token: string, valores: ValoresAlta, ahora = new Date()): Promise<boolean> {
  if (!tokenConForma(token)) return false
  const filas = await consulta<{ id: string }>(
    `update altas_cliente set enviado_en = $3::timestamptz, datos = $2::jsonb
      where huella = $1 and enviado_en is null and caduca_en > $3::timestamptz
      returning id`,
    [huellaDe(token), JSON.stringify(valores), ahora.toISOString()]
  )
  return filas.length === 1
}

/** Primero las recibidas (la más reciente arriba), luego los enlaces sin usar (el que antes caduca, arriba). */
export async function listarAltas(): Promise<Alta[]> {
  const filas = await consulta<Fila>(
    `select ${COLUMNAS} from altas_cliente
      order by enviado_en is null, enviado_en desc, caduca_en asc`
  )
  return filas.map(aAlta)
}

export async function obtenerAlta(id: string): Promise<Alta | null> {
  const filas = await consulta<Fila>(`select ${COLUMNAS} from altas_cliente where id = $1`, [id])
  return filas[0] ? aAlta(filas[0]) : null
}

export async function contarRecibidas(): Promise<number> {
  const filas = await consulta<{ n: number }>(
    `select count(*)::int as n from altas_cliente where enviado_en is not null`
  )
  return filas[0]?.n ?? 0
}

/**
 * Crea el cliente con los datos revisados y borra la solicitud, todo a la vez. Devuelve el id
 * del cliente, o null si el alta ya no existe (revisada por la otra persona, o caducada). Si el
 * NIF ya está registrado, la base lo rechaza y el alta sigue ahí.
 */
export async function aceptarAlta(id: string, datos: DatosCliente, por: Autor): Promise<string | null> {
  return transaccion(async (q) => {
    const filas = await q<{ id: string }>(
      `select id from altas_cliente where id = $1 and enviado_en is not null for update`,
      [id]
    )
    if (!filas[0]) return null
    const clienteId = await insertarCliente(q, datos, por, "desde un enlace de alta")
    await q(`delete from altas_cliente where id = $1`, [id])
    return clienteId
  })
}

/** Descarta un alta recibida o anula un enlace sin usar: se borra entera. */
export async function borrarAlta(id: string): Promise<boolean> {
  const filas = await consulta<{ id: string }>(`delete from altas_cliente where id = $1 returning id`, [id])
  return filas.length === 1
}

/**
 * Borra lo que ha cumplido su plazo: los enlaces caducados sin usar y las altas enviadas hace
 * más de 30 días que nadie ha revisado.
 */
export async function purgarAltas(ahora = new Date()): Promise<number> {
  const filas = await consulta<{ n: number }>(
    `with b as (
       delete from altas_cliente
        where (enviado_en is null and caduca_en <= $1::timestamptz)
           or (enviado_en is not null and enviado_en < $1::timestamptz - make_interval(days => $2))
        returning 1
     )
     select count(*)::int as n from b`,
    [ahora.toISOString(), DIAS_REVISION]
  )
  return filas[0]?.n ?? 0
}

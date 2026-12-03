import "server-only"
import { consulta, transaccion, type Consulta } from "@/lib/db"
import type { Autor } from "@/lib/clientes/validacion"
import type { DatosClausula, EstadoClausula } from "./validacion"

/**
 * Biblioteca de cláusulas. El texto lo redactan o validan los asesores y vive
 * solo en la base (este repositorio es público). Reglas que se cumplen aquí y
 * no en la pantalla:
 *  - una versión validada o retirada no se edita: se crea una versión nueva;
 *  - solo puede haber un borrador por código (índice único en la base);
 *  - no se valida una cláusula sin texto;
 *  - cada paso deja su rastro (quién y cuándo) en `clausula_eventos`.
 */

export type Clausula = {
  id: string
  codigo: string
  version: number
  titulo: string
  texto: string
  estado: EstadoClausula
  validadaPor: string
  /** «AAAA-MM-DD», o null si no está validada. */
  validadaEn: string | null
  creadoEn: Date
}

type Fila = {
  id: string
  codigo: string
  version: number
  titulo: string
  texto: string
  estado: EstadoClausula
  validada_por: string
  validada_en: string | null
  creado_en: Date
}

// `validada_en` es un `date`: se pide ya como «AAAA-MM-DD» para que no pase por la zona horaria.
const COLUMNAS = `id, codigo, version, titulo, texto, estado, validada_por,
  to_char(validada_en, 'YYYY-MM-DD') as validada_en, creado_en`

function aClausula(f: Fila): Clausula {
  return {
    id: f.id,
    codigo: f.codigo,
    version: f.version,
    titulo: f.titulo,
    texto: f.texto,
    estado: f.estado,
    validadaPor: f.validada_por,
    validadaEn: f.validada_en,
    creadoEn: f.creado_en,
  }
}

/** Resultado de una operación que puede no proceder por el estado de la cláusula. */
export type Resultado = { ok: true; id: string } | { ok: false; error: string }

async function anotar(
  q: Consulta,
  clausulaId: string,
  evento: string,
  detalle: string,
  por: Autor
) {
  await q(
    `insert into clausula_eventos (clausula_id, evento, detalle, hecho_por) values ($1, $2, $3, $4)`,
    [clausulaId, evento, detalle, por]
  )
}

/** Todas las versiones de todas las cláusulas, por código y de la más nueva a la más antigua. */
export async function listarClausulas(): Promise<Clausula[]> {
  const filas = await consulta<Fila>(`select ${COLUMNAS} from clausulas order by codigo, version desc`)
  return filas.map(aClausula)
}

export async function obtenerClausula(id: string): Promise<Clausula | null> {
  const filas = await consulta<Fila>(`select ${COLUMNAS} from clausulas where id = $1`, [id])
  return filas[0] ? aClausula(filas[0]) : null
}

/** Las cláusulas con esos ids (las que lleva un documento), sin importar su estado. */
export async function obtenerClausulasPorIds(ids: string[]): Promise<Clausula[]> {
  if (ids.length === 0) return []
  const filas = await consulta<Fila>(`select ${COLUMNAS} from clausulas where id = any($1::uuid[])`, [ids])
  return filas.map(aClausula)
}

/** Todas las versiones de un código, de la más nueva a la más antigua. */
export async function versionesDe(codigo: string): Promise<Clausula[]> {
  const filas = await consulta<Fila>(`select ${COLUMNAS} from clausulas where codigo = $1 order by version desc`, [
    codigo,
  ])
  return filas.map(aClausula)
}

/**
 * La versión que se ofrece al montar un documento: la validada más reciente de
 * cada código. Lo que ya se firmó con una versión anterior no cambia.
 */
export async function vigentes(): Promise<Clausula[]> {
  const filas = await consulta<Fila>(
    `select distinct on (codigo) ${COLUMNAS} from clausulas
      where estado = 'validada' order by codigo, version desc`
  )
  return filas.map(aClausula)
}

/**
 * Lo que se ofrece en el editor de un borrador: por cada código, la validada más
 * reciente y, si no hay ninguna validada, su borrador. Así se puede montar un
 * contrato completo mientras los asesores revisan los textos; el documento no
 * se puede enviar hasta que todas sus cláusulas estén validadas (eso lo impide
 * `cambiarEstado` en la base, no esta lista).
 */
export async function ofrecibles(): Promise<Clausula[]> {
  const filas = await consulta<Fila>(
    `select distinct on (codigo) ${COLUMNAS} from clausulas
      where estado in ('validada', 'borrador')
      order by codigo, (estado = 'validada') desc, version desc`
  )
  return filas.map(aClausula)
}

export type ResumenImportacion = {
  creadas: string[]
  actualizadas: string[]
  nuevasVersiones: string[]
  sinCambios: string[]
}

/**
 * Importa textos en bloque (p. ej. un paquete de cláusulas para los asesores),
 * SIEMPRE como borrador. Por cada código:
 *  - si no existe, crea la versión 1;
 *  - si tiene borrador, le cambia título y texto (si cambian);
 *  - si solo tiene versiones validadas o retiradas y el texto es distinto del de
 *    la más reciente, crea una versión nueva en borrador (la validada no se toca);
 *  - si el texto es el mismo, no hace nada.
 * Todo en una transacción: o entra el paquete entero o nada.
 */
export async function importarBorradores(lista: DatosClausula[], por: Autor): Promise<ResumenImportacion> {
  return transaccion(async (q) => {
    const resumen: ResumenImportacion = { creadas: [], actualizadas: [], nuevasVersiones: [], sinCambios: [] }
    for (const c of lista) {
      await q(`select pg_advisory_xact_lock(hashtext($1))`, [`clausula:${c.codigo}`])
      const existentes = await q<Fila>(
        `select ${COLUMNAS} from clausulas where codigo = $1 order by version desc`,
        [c.codigo]
      )
      if (existentes.length === 0) {
        const filas = await q<{ id: string }>(
          `insert into clausulas (codigo, titulo, texto) values ($1, $2, $3) returning id`,
          [c.codigo, c.titulo, c.texto]
        )
        await anotar(q, filas[0].id, "creada", "versión 1 (importada)", por)
        resumen.creadas.push(c.codigo)
        continue
      }
      const borrador = existentes.find((e) => e.estado === "borrador")
      if (borrador) {
        if (borrador.titulo === c.titulo && borrador.texto === c.texto) {
          resumen.sinCambios.push(c.codigo)
          continue
        }
        await q(`update clausulas set titulo = $2, texto = $3 where id = $1`, [borrador.id, c.titulo, c.texto])
        await anotar(q, borrador.id, "editada", "importada", por)
        resumen.actualizadas.push(c.codigo)
        continue
      }
      const ultima = existentes[0]
      if (ultima.titulo === c.titulo && ultima.texto === c.texto) {
        resumen.sinCambios.push(c.codigo)
        continue
      }
      const nueva = await q<{ id: string; version: number }>(
        `insert into clausulas (codigo, version, titulo, texto) values ($1, $2, $3, $4) returning id, version`,
        [c.codigo, ultima.version + 1, c.titulo, c.texto]
      )
      await anotar(q, nueva[0].id, "creada", `versión ${nueva[0].version} (importada)`, por)
      resumen.nuevasVersiones.push(c.codigo)
    }
    return resumen
  })
}

/** Crea la versión 1 de un código nuevo, en borrador. */
export async function crearClausula(datos: DatosClausula, por: Autor): Promise<Resultado> {
  return transaccion(async (q) => {
    const existe = await q<{ id: string }>(`select id from clausulas where codigo = $1 limit 1`, [datos.codigo])
    if (existe.length > 0) return { ok: false, error: "clausula-codigo-repetido" } as const
    const filas = await q<{ id: string }>(
      `insert into clausulas (codigo, titulo, texto) values ($1, $2, $3) returning id`,
      [datos.codigo, datos.titulo, datos.texto]
    )
    await anotar(q, filas[0].id, "creada", "versión 1", por)
    return { ok: true, id: filas[0].id } as const
  })
}

/** Cambia el título y el texto de un BORRADOR. Una versión validada o retirada no se edita. */
export async function guardarBorrador(
  id: string,
  datos: { titulo: string; texto: string },
  por: Autor
): Promise<Resultado> {
  return transaccion(async (q) => {
    const filas = await q<Fila>(`select ${COLUMNAS} from clausulas where id = $1 for update`, [id])
    const actual = filas[0]
    if (!actual) return { ok: false, error: "clausula-no-encontrada" } as const
    if (actual.estado !== "borrador") return { ok: false, error: "clausula-no-editable" } as const
    const cambia: string[] = []
    if (actual.titulo !== datos.titulo) cambia.push("título")
    if (actual.texto !== datos.texto) cambia.push("texto")
    if (cambia.length === 0) return { ok: true, id } as const
    await q(`update clausulas set titulo = $2, texto = $3 where id = $1`, [id, datos.titulo, datos.texto])
    await anotar(q, id, "editada", cambia.join(", "), por)
    return { ok: true, id } as const
  })
}

/**
 * Crea la versión siguiente de un código a partir de una validada o retirada,
 * como borrador con el mismo texto. Si ya hay un borrador, devuelve ese.
 */
export async function nuevaVersion(id: string, por: Autor): Promise<Resultado> {
  return transaccion(async (q) => {
    const filas = await q<Fila>(`select ${COLUMNAS} from clausulas where id = $1`, [id])
    const base = filas[0]
    if (!base) return { ok: false, error: "clausula-no-encontrada" } as const
    // Se bloquea el código para que dos personas no creen a la vez la misma versión.
    await q(`select pg_advisory_xact_lock(hashtext($1))`, [`clausula:${base.codigo}`])
    const borrador = await q<{ id: string }>(
      `select id from clausulas where codigo = $1 and estado = 'borrador'`,
      [base.codigo]
    )
    if (borrador[0]) return { ok: true, id: borrador[0].id } as const
    const nueva = await q<{ id: string; version: number }>(
      `insert into clausulas (codigo, version, titulo, texto)
       select codigo, max_v + 1, $2::text, $3::text from (
         select codigo, max(version) as max_v from clausulas where codigo = $1 group by codigo
       ) t
       returning id, version`,
      [base.codigo, base.titulo, base.texto]
    )
    await anotar(q, nueva[0].id, "creada", `versión ${nueva[0].version}, a partir de la ${base.version}`, por)
    return { ok: true, id: nueva[0].id } as const
  })
}

/** Pasa un borrador a validada. Hace falta texto; el asesor y la fecha quedan escritos. */
export async function validarClausula(
  id: string,
  validacion: { validadaPor: string; validadaEn: string },
  por: Autor
): Promise<Resultado> {
  return transaccion(async (q) => {
    const filas = await q<Fila>(`select ${COLUMNAS} from clausulas where id = $1 for update`, [id])
    const actual = filas[0]
    if (!actual) return { ok: false, error: "clausula-no-encontrada" } as const
    if (actual.estado !== "borrador") return { ok: false, error: "clausula-no-editable" } as const
    if (actual.texto.trim().length === 0) return { ok: false, error: "clausula-sin-texto" } as const
    await q(`update clausulas set estado = 'validada', validada_por = $2, validada_en = $3 where id = $1`, [
      id,
      validacion.validadaPor,
      validacion.validadaEn,
    ])
    await anotar(q, id, "validada", `por ${validacion.validadaPor}, el ${validacion.validadaEn}`, por)
    return { ok: true, id } as const
  })
}

/** Retira una cláusula validada: deja de ofrecerse en documentos nuevos. */
export async function retirarClausula(id: string, por: Autor): Promise<Resultado> {
  return transaccion(async (q) => {
    const filas = await q<Fila>(`select ${COLUMNAS} from clausulas where id = $1 for update`, [id])
    const actual = filas[0]
    if (!actual) return { ok: false, error: "clausula-no-encontrada" } as const
    if (actual.estado !== "validada") return { ok: false, error: "clausula-no-editable" } as const
    await q(`update clausulas set estado = 'retirada' where id = $1`, [id])
    await anotar(q, id, "retirada", "", por)
    return { ok: true, id } as const
  })
}

export type EventoClausula = { evento: string; detalle: string; hechoPor: Autor; creadoEn: Date }

/** Historial de todas las versiones de un código, del más reciente al más antiguo. */
export async function eventosDe(codigo: string): Promise<(EventoClausula & { version: number })[]> {
  const filas = await consulta<{
    evento: string
    detalle: string
    hecho_por: Autor
    creado_en: Date
    version: number
  }>(
    `select e.evento, e.detalle, e.hecho_por, e.creado_en, c.version
       from clausula_eventos e join clausulas c on c.id = e.clausula_id
      where c.codigo = $1 order by e.creado_en desc, e.id desc limit 80`,
    [codigo]
  )
  return filas.map((f) => ({
    evento: f.evento,
    detalle: f.detalle,
    hechoPor: f.hecho_por,
    creadoEn: f.creado_en,
    version: f.version,
  }))
}

"use server"

import { redirect } from "next/navigation"
import { exigirAdmin } from "@/lib/admin/sesion"
import { valoresDe } from "@/lib/admin/estado-formulario"
import { leerAutor } from "@/lib/clientes/validacion"
import type { EstadoClausulaForm } from "@/lib/clausulas/estado"
import { MAX_PEGADO, NOMBRE_MOTIVO, leerPaquete } from "@/lib/clausulas/importar"
import {
  crearClausula,
  guardarBorrador,
  importarBorradores,
  nuevaVersion,
  retirarClausula,
  validarClausula,
  type ResumenImportacion,
} from "@/lib/clausulas/repo"
import {
  CAMPOS_CLAUSULA,
  leerClausula,
  leerTextoClausula,
  leerValidacion,
} from "@/lib/clausulas/validacion"
import { claveDiaMadrid } from "@/lib/reservas/huecos"
import { esUuid, type Leer } from "@/lib/reservas/validacion"

/**
 * Acciones de la biblioteca de cláusulas. Cada una empieza por `exigirAdmin()`.
 * Las de formulario largo (crear y guardar el texto) devuelven el error y lo
 * escrito para no vaciar el formulario; las cortas siguen la norma del admin y
 * terminan en redirect con ?ok=… o ?error=…
 */

function lector(datos: FormData): Leer {
  return (campo) => {
    const valor = datos.get(campo)
    return typeof valor === "string" ? valor.trim() : ""
  }
}

function fallo(anterior: EstadoClausulaForm, error: string, leer: Leer): EstadoClausulaForm {
  return { error, valores: valoresDe(leer, CAMPOS_CLAUSULA), intento: anterior.intento + 1 }
}

/** El texto no se recorta: un contrato lleva saltos de línea y sangrías que importan. */
function conTextoSinRecortar(datos: FormData, leer: Leer): Leer {
  return (campo) => {
    if (campo !== "texto") return leer(campo)
    const valor = datos.get("texto")
    return typeof valor === "string" ? valor.replace(/\r\n/g, "\n").replace(/\s+$/, "") : ""
  }
}

export async function crearClausulaAccion(
  anterior: EstadoClausulaForm,
  datos: FormData
): Promise<EstadoClausulaForm> {
  await exigirAdmin()
  const leer = conTextoSinRecortar(datos, lector(datos))

  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo(anterior, "hecho-por", leer)
  const r = leerClausula(leer)
  if (!r.ok) return fallo(anterior, r.error, leer)

  let resultado
  try {
    resultado = await crearClausula(r.clausula, autor)
  } catch (error) {
    console.error("[admin] no se pudo crear la cláusula:", error)
    return fallo(anterior, "servidor", leer)
  }
  if (!resultado.ok) return fallo(anterior, resultado.error, leer)
  redirect(`/admin/clausulas/${resultado.id}?ok=clausula-creada`)
}

export async function guardarClausulaAccion(
  anterior: EstadoClausulaForm,
  datos: FormData
): Promise<EstadoClausulaForm> {
  await exigirAdmin()
  const leer = conTextoSinRecortar(datos, lector(datos))

  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/clausulas?error=clausula-no-encontrada")
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo(anterior, "hecho-por", leer)
  const r = leerTextoClausula(leer)
  if (!r.ok) return fallo(anterior, r.error, leer)

  let resultado
  try {
    resultado = await guardarBorrador(id, { titulo: r.titulo, texto: r.texto }, autor)
  } catch (error) {
    console.error("[admin] no se pudo guardar la cláusula:", error)
    return fallo(anterior, "servidor", leer)
  }
  if (!resultado.ok) {
    if (resultado.error === "clausula-no-encontrada") redirect("/admin/clausulas?error=clausula-no-encontrada")
    return fallo(anterior, resultado.error, leer)
  }
  redirect(`/admin/clausulas/${id}?ok=clausula-guardada`)
}

export async function validarClausulaAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/clausulas?error=clausula-no-encontrada")
  const volver = `/admin/clausulas/${id}`

  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(`${volver}?error=hecho-por`)
  const v = leerValidacion(leer, claveDiaMadrid(new Date()))
  if (!v.ok) redirect(`${volver}?error=${v.error}`)

  let resultado
  try {
    resultado = await validarClausula(id, { validadaPor: v.validadaPor, validadaEn: v.validadaEn }, autor)
  } catch (error) {
    console.error("[admin] no se pudo validar la cláusula:", error)
    redirect(`${volver}?error=servidor`)
  }
  redirect(resultado.ok ? `${volver}?ok=clausula-validada` : `${volver}?error=${resultado.error}`)
}

export async function retirarClausulaAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/clausulas?error=clausula-no-encontrada")
  const volver = `/admin/clausulas/${id}`

  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(`${volver}?error=hecho-por`)
  let resultado
  try {
    resultado = await retirarClausula(id, autor)
  } catch (error) {
    console.error("[admin] no se pudo retirar la cláusula:", error)
    redirect(`${volver}?error=servidor`)
  }
  redirect(resultado.ok ? `${volver}?ok=clausula-retirada` : `${volver}?error=${resultado.error}`)
}

/** Lo que devuelve la importación: el resumen, o el error y lo pegado para no perderlo. */
export type EstadoImportacion = {
  intento: number
  error?: string
  pegado?: string
  resumen?: ResumenImportacion
  /** Lo que no se pudo leer, ya en frases («PAG-01: no tiene un bloque…»). */
  avisos?: string[]
}

/**
 * Importa un paquete de cláusulas pegado en markdown, siempre como borradores.
 * Lo que no se puede leer se avisa y no impide importar el resto.
 */
export async function importarClausulasAccion(
  anterior: EstadoImportacion,
  datos: FormData
): Promise<EstadoImportacion> {
  await exigirAdmin()
  const crudo = datos.get("paquete")
  const pegado = typeof crudo === "string" ? crudo : ""
  const falla = (error: string): EstadoImportacion => ({ intento: anterior.intento + 1, error, pegado })

  const autor = leerAutor(lector(datos)("hecho_por"))
  if (!autor) return falla("hecho-por")
  if (!pegado.trim()) return falla("importar-vacio")
  if (pegado.length > MAX_PEGADO) return falla("importar-largo")

  const { clausulas, errores } = leerPaquete(pegado)
  const avisos = errores.map((e) => `${e.codigo ? `${e.codigo}: ` : ""}${NOMBRE_MOTIVO[e.motivo]}`)
  if (clausulas.length === 0) return { ...falla("importar-nada"), avisos }

  try {
    const resumen = await importarBorradores(clausulas, autor)
    return { intento: anterior.intento + 1, resumen, avisos }
  } catch (error) {
    console.error("[admin] no se pudieron importar las cláusulas:", error)
    return falla("servidor")
  }
}

export async function nuevaVersionAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/clausulas?error=clausula-no-encontrada")

  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(`/admin/clausulas/${id}?error=hecho-por`)
  let resultado
  try {
    resultado = await nuevaVersion(id, autor)
  } catch (error) {
    console.error("[admin] no se pudo crear la versión:", error)
    redirect(`/admin/clausulas/${id}?error=servidor`)
  }
  redirect(
    resultado.ok
      ? `/admin/clausulas/${resultado.id}?ok=clausula-version-creada`
      : `/admin/clausulas/${id}?error=${resultado.error}`
  )
}

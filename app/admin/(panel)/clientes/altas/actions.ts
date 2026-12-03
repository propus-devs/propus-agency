"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { exigirAdmin } from "@/lib/admin/sesion"
import { leerNota } from "@/lib/clientes/altas"
import { aceptarAlta, borrarAlta, crearEnlace } from "@/lib/clientes/altas-repo"
import type { EstadoCliente, EstadoEnlaceNuevo } from "@/lib/clientes/estado"
import { esNifRepetido } from "@/lib/clientes/repo"
import { leerAutor, leerCliente, valoresEscritos } from "@/lib/clientes/validacion"
import { esUuid, type Leer } from "@/lib/reservas/validacion"
import { siteUrl } from "@/lib/site"

/**
 * Acciones de las altas por enlace. Cada una empieza por `exigirAdmin()` (una acción es un
 * endpoint público). Crear un enlace devuelve el enlace en la respuesta y no redirige: es la
 * única vez que se puede ver, porque en la base solo queda su huella.
 */

function lector(datos: FormData): Leer {
  return (campo) => {
    const valor = datos.get(campo)
    return typeof valor === "string" ? valor.trim() : ""
  }
}

export async function crearEnlaceAccion(anterior: EstadoEnlaceNuevo, datos: FormData): Promise<EstadoEnlaceNuevo> {
  await exigirAdmin()
  const leer = lector(datos)
  const intento = anterior.intento + 1
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return { intento, error: "hecho-por" }
  const nota = leerNota(leer("nota"))
  if (!nota.ok) return { intento, error: nota.error }

  try {
    const { token, caducaEn } = await crearEnlace(nota.nota, autor)
    revalidatePath("/admin/clientes/altas")
    return { intento, enlace: `${siteUrl}/alta/${token}`, caducaEn: caducaEn.toISOString(), nota: nota.nota }
  } catch (error) {
    console.error("[admin] no se pudo crear el enlace de alta:", error)
    return { intento, error: "servidor" }
  }
}

/** Anula un enlace sin usar o descarta un alta recibida: en los dos casos se borra entera. */
export async function borrarAltaAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  const ok = leer("tipo") === "anular" ? "enlace-anulado" : "alta-descartada"
  if (!esUuid(id)) redirect("/admin/clientes/altas?error=alta-no-encontrada")
  let borrada = false
  try {
    borrada = await borrarAlta(id)
  } catch (error) {
    console.error("[admin] no se pudo borrar el alta:", error)
    redirect("/admin/clientes/altas?error=servidor")
  }
  redirect(borrada ? `/admin/clientes/altas?ok=${ok}` : "/admin/clientes/altas?error=alta-no-encontrada")
}

/** Crea el cliente con los datos revisados (los del alta, quizá corregidos) y borra el alta. */
export async function aceptarAltaAccion(anterior: EstadoCliente, datos: FormData): Promise<EstadoCliente> {
  await exigirAdmin()
  const leer = lector(datos)
  const fallo = (error: string): EstadoCliente => ({
    error,
    valores: valoresEscritos(leer),
    intento: anterior.intento + 1,
  })

  const altaId = leer("alta_id")
  if (!esUuid(altaId)) redirect("/admin/clientes/altas?error=alta-no-encontrada")
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo("hecho-por")
  const r = leerCliente(leer)
  if (!r.ok) return fallo(r.error)

  let clienteId: string | null
  try {
    clienteId = await aceptarAlta(altaId, r.cliente, autor)
  } catch (error) {
    if (esNifRepetido(error)) return fallo("cliente-nif-repetido")
    console.error("[admin] no se pudo crear el cliente desde el alta:", error)
    return fallo("servidor")
  }
  if (!clienteId) redirect("/admin/clientes/altas?error=alta-no-encontrada")
  redirect(`/admin/clientes/${clienteId}?ok=cliente-creado`)
}

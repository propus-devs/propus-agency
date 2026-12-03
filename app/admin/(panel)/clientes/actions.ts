"use server"

import { redirect } from "next/navigation"
import { exigirAdmin } from "@/lib/admin/sesion"
import type { EstadoCliente } from "@/lib/clientes/estado"
import { actualizarCliente, crearCliente, esNifRepetido } from "@/lib/clientes/repo"
import { leerAutor, leerCliente, valoresEscritos } from "@/lib/clientes/validacion"
import { esUuid, type Leer } from "@/lib/reservas/validacion"

/**
 * Acciones de los clientes. Cada una empieza por `exigirAdmin()` (una acción es
 * un endpoint público). Si algo falla devuelven el error y lo escrito, para que
 * el formulario no se vacíe; si sale bien, redirigen a la ficha con ?ok=…
 */

function lector(datos: FormData): Leer {
  return (campo) => {
    const valor = datos.get(campo)
    return typeof valor === "string" ? valor.trim() : ""
  }
}

function fallo(anterior: EstadoCliente, error: string, leer: Leer): EstadoCliente {
  return { error, valores: valoresEscritos(leer), intento: anterior.intento + 1 }
}

export async function crearClienteAccion(
  anterior: EstadoCliente,
  datos: FormData
): Promise<EstadoCliente> {
  await exigirAdmin()
  const leer = lector(datos)

  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo(anterior, "hecho-por", leer)
  const r = leerCliente(leer)
  if (!r.ok) return fallo(anterior, r.error, leer)

  let id: string
  try {
    id = await crearCliente(r.cliente, autor)
  } catch (error) {
    if (esNifRepetido(error)) return fallo(anterior, "cliente-nif-repetido", leer)
    console.error("[admin] no se pudo crear el cliente:", error)
    return fallo(anterior, "servidor", leer)
  }
  redirect(`/admin/clientes/${id}?ok=cliente-creado`)
}

export async function guardarClienteAccion(
  anterior: EstadoCliente,
  datos: FormData
): Promise<EstadoCliente> {
  await exigirAdmin()
  const leer = lector(datos)

  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/clientes?error=cliente-no-encontrado")
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo(anterior, "hecho-por", leer)
  const r = leerCliente(leer)
  if (!r.ok) return fallo(anterior, r.error, leer)

  let existe: boolean
  try {
    existe = await actualizarCliente(id, r.cliente, autor)
  } catch (error) {
    if (esNifRepetido(error)) return fallo(anterior, "cliente-nif-repetido", leer)
    console.error("[admin] no se pudo guardar el cliente:", error)
    return fallo(anterior, "servidor", leer)
  }
  redirect(existe ? `/admin/clientes/${id}?ok=cliente-guardado` : "/admin/clientes?error=cliente-no-encontrado")
}

"use server"

import { headers } from "next/headers"
import { after } from "next/server"
import { leerAlta, valoresEscritosAlta } from "@/lib/clientes/altas"
import { recibirAlta } from "@/lib/clientes/altas-repo"
import { avisarAltaRecibida } from "@/lib/clientes/aviso-alta"
import type { EstadoAltaPublica } from "@/lib/clientes/estado"
import type { Leer } from "@/lib/clientes/validacion"
import { hayBaseDeDatos } from "@/lib/db"
import { ipDeCabeceras } from "@/lib/http/ip"
import { crearLimitador } from "@/lib/reservas/limite"
import { purgarSiToca } from "@/lib/reservas/repo"

// Un cliente envía una vez (y quizá corrige un par de errores): 10 intentos por hora y por IP
// sobran. El tope general frena a quien reparta intentos entre muchas IP. La IP solo vive en memoria.
const porIp = crearLimitador("alta-ip", 10, 3_600_000)
const general = crearLimitador("alta-general", 60, 3_600_000)

function lector(datos: FormData): Leer {
  return (campo) => {
    const valor = datos.get(campo)
    return typeof valor === "string" ? valor.trim() : ""
  }
}

/**
 * Recibe el formulario público de alta. Sin sesión: lo que protege es el enlace (código de 256
 * bits, un solo uso, 7 días), que se comprueba al guardar. Valida con las mismas reglas que la
 * ficha del admin. Los registros no llevan datos de la persona.
 */
export async function enviarAltaAccion(anterior: EstadoAltaPublica, datos: FormData): Promise<EstadoAltaPublica> {
  const leer = lector(datos)
  const intento = anterior.intento + 1
  const fallo = (error: string): EstadoAltaPublica => ({ intento, error, valores: valoresEscritosAlta(leer) })

  const ip = ipDeCabeceras(await headers())
  const limiteIp = porIp.intentar(ip)
  const limiteGeneral = general.intentar("todas")
  if (!limiteIp.permitido || !limiteGeneral.permitido) return fallo("alta-limite")
  if (!hayBaseDeDatos()) return fallo("servidor")

  const r = leerAlta(leer)
  if (!r.ok) return fallo(r.error)

  let guardada: boolean
  try {
    guardada = await recibirAlta(leer("token"), r.valores)
  } catch (error) {
    console.error("[alta] no se pudo guardar un alta:", error instanceof Error ? error.name : "error")
    return fallo("servidor")
  }
  if (!guardada) return { intento, error: "alta-enlace" }

  after(() => avisarAltaRecibida())
  after(() => purgarSiToca())
  return { intento, hecho: true }
}

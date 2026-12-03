import type { EstadoFormulario } from "@/lib/admin/estado-formulario"
import type { ValoresAlta } from "./altas"
import type { ValoresCliente } from "./validacion"

export { ESTADO_INICIAL } from "@/lib/admin/estado-formulario"

/** Respuesta de la acción del formulario de cliente cuando algo falla (ver `EstadoFormulario`). */
export type EstadoCliente = EstadoFormulario<ValoresCliente>

/** Respuesta de «crear enlace de alta»: el enlace solo se ve aquí, una vez (no se guarda en claro). */
export type EstadoEnlaceNuevo = {
  intento: number
  error?: string
  enlace?: string
  /** Fecha de caducidad en ISO. */
  caducaEn?: string
  nota?: string
}

export const ENLACE_INICIAL: EstadoEnlaceNuevo = { intento: 0 }

/** Respuesta del formulario público de alta. */
export type EstadoAltaPublica = {
  intento: number
  error?: string
  valores?: ValoresAlta
  hecho?: boolean
}

export const ALTA_PUBLICA_INICIAL: EstadoAltaPublica = { intento: 0 }

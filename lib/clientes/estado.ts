import type { EstadoFormulario } from "@/lib/admin/estado-formulario"
import type { ValoresCliente } from "./validacion"

export { ESTADO_INICIAL } from "@/lib/admin/estado-formulario"

/** Respuesta de la acción del formulario de cliente cuando algo falla (ver `EstadoFormulario`). */
export type EstadoCliente = EstadoFormulario<ValoresCliente>

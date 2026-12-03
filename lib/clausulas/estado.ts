import type { EstadoFormulario } from "@/lib/admin/estado-formulario"
import type { ValoresClausula } from "./validacion"

export { ESTADO_INICIAL } from "@/lib/admin/estado-formulario"

/** Respuesta de la acción del formulario de cláusula cuando algo falla (ver `EstadoFormulario`). */
export type EstadoClausulaForm = EstadoFormulario<ValoresClausula>

import type { EstadoFormulario } from "@/lib/admin/estado-formulario"

export { ESTADO_INICIAL } from "@/lib/admin/estado-formulario"

/**
 * Respuesta de la acción del editor de documentos cuando algo falla: el error y
 * TODO lo escrito (campo a campo, con los nombres de campo del editor), para no
 * perder un contrato a medias. Ver `EstadoFormulario`.
 */
export type EstadoEditor = EstadoFormulario<Record<string, string>>

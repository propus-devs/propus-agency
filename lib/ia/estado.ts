import type { TareaIA } from "./minimo"

/** Lo que devuelve la acción de ayuda con IA: un texto propuesto o un código de error. */
export type RespuestaIA = {
  tarea: TareaIA
  texto?: string
  error?: string
  /** Para los errores de «datos personales»: dónde se vio (el título, un concepto…). */
  donde?: string
}

/**
 * Lo que devuelve la acción de un formulario del admin cuando algo falla: el
 * código del error (que se traduce en lib/admin/mensajes.ts) y lo que se había
 * escrito, para no obligar a teclearlo todo otra vez. Si todo va bien, la acción
 * no devuelve nada: redirige a la pantalla que toque con ?ok=…
 *
 * `intento` cambia con cada respuesta y sirve de `key` del formulario: sin él,
 * React 19 vacía los campos al terminar la acción.
 *
 * Se usa solo en formularios largos, donde perder lo escrito por un error
 * duele. Los cortos siguen la norma del admin: la acción termina en redirect.
 */
export type EstadoFormulario<V> = {
  error?: string
  valores?: V
  intento: number
}

export const ESTADO_INICIAL = { intento: 0 } as const

/** Lo escrito en el formulario, campo a campo, para volver a pintarlo. */
export function valoresDe<C extends string>(
  leer: (campo: string) => string,
  campos: readonly C[]
): Partial<Record<C, string>> {
  const valores: Partial<Record<C, string>> = {}
  for (const campo of campos) valores[campo] = leer(campo)
  return valores
}

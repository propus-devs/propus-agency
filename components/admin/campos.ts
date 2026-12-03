/** Clases compartidas por los formularios del admin (mismo aspecto que `Input`). */

export const claseEtiqueta = "text-sm font-medium"

/** Como claseEtiqueta, pero en bloque: sin esto, una etiqueta (elemento en línea) se queda al lado de un campo estrecho en vez de encima. */
export const claseEtiquetaBloque = "block text-sm font-medium"

export const claseAyuda = "text-xs text-muted-foreground"

/** `<select>` nativo con el mismo aspecto que `Input`: funciona sin JavaScript y en el móvil. */
export const claseSelect =
  "h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"

/** Área de texto con el mismo aspecto que `Input`. */
export const claseTextarea =
  "min-h-24 w-full rounded-md border border-input bg-transparent px-2.5 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

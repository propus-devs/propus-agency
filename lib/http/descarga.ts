/**
 * Respuesta para descargar o abrir un fichero guardado. Cabeceras pensadas para
 * datos de clientes: nada de caché compartida y nada de que el navegador
 * «adivine» el tipo.
 */

/** Nombre para `Content-Disposition`: una versión solo ASCII y otra con todos los caracteres. */
function cabeceraNombre(modo: "inline" | "attachment", nombre: string): string {
  const ascii = nombre.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")
  return `${modo}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre)}`
}

export function respuestaDeArchivo(
  bytes: Uint8Array,
  nombre: string,
  mime: string,
  modo: "inline" | "attachment" = "attachment"
): Response {
  const cabeceras: Record<string, string> = {
    "Content-Type": mime,
    "Content-Length": String(bytes.byteLength),
    "Content-Disposition": cabeceraNombre(modo, nombre),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  }
  // Una imagen no necesita cargar nada: si alguien colara otra cosa, que no ejecute. Pero un PDF NO
  // puede llevar `sandbox`: el visor de PDF de Chrome necesita justo lo que ese `sandbox` prohíbe y
  // se queda en «contenido bloqueado». Su protección es el tipo comprobado por los bytes y `nosniff`.
  if (mime !== "application/pdf") cabeceras["Content-Security-Policy"] = "default-src 'none'; sandbox"
  return new Response(Buffer.from(bytes), { headers: cabeceras })
}

export function noEncontrado(): Response {
  return new Response("No encontrado", { status: 404, headers: { "Cache-Control": "private, no-store" } })
}

/** Redirección 303 con ruta relativa: detrás del proxy no se sabe con seguridad cuál es el host público. */
export function redirigir(ruta: string): Response {
  return new Response(null, { status: 303, headers: { Location: ruta, "Cache-Control": "private, no-store" } })
}

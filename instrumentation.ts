/**
 * Se ejecuta una vez al arrancar el servidor. Programa el borrado de los datos que ya han
 * cumplido su plazo (lib/purga/programada.ts). Solo en Node.js: en Edge no hay base de datos.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { programarPurga } = await import("@/lib/purga/programada")
  programarPurga()
}

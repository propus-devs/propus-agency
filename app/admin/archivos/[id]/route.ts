import { exigirAdmin } from "@/lib/admin/sesion"
import { obtenerArchivo } from "@/lib/archivos/repo"
import { noEncontrado, respuestaDeArchivo } from "@/lib/http/descarga"
import { esUuid } from "@/lib/reservas/validacion"

/** Descarga de un archivo guardado de un cliente. Cuelga de /admin por la cookie de sesión. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const { id } = await params
  if (!esUuid(id)) return noEncontrado()
  const archivo = await obtenerArchivo(id)
  if (!archivo) return noEncontrado()
  // Los PDF se abren en el navegador; las imágenes se descargan.
  return respuestaDeArchivo(
    archivo.datos,
    archivo.nombre,
    archivo.mime,
    archivo.mime === "application/pdf" ? "inline" : "attachment"
  )
}

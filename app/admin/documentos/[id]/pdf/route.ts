import { exigirAdmin } from "@/lib/admin/sesion"
import { listarArchivosDocumento, obtenerArchivo } from "@/lib/archivos/repo"
import { respuestaDeArchivo, noEncontrado } from "@/lib/http/descarga"
import { generarPdf } from "@/lib/documentos/pdf"
import { obtenerDocumento, obtenerVersion } from "@/lib/documentos/repo"
import { evaluarDocumento } from "@/lib/documentos/servicio"
import { claveDiaMadrid } from "@/lib/reservas/huecos"
import { esUuid } from "@/lib/reservas/validacion"

/**
 * PDF de un documento. Cuelga de /admin porque la cookie de sesión solo viaja
 * a esa ruta.
 *
 * - Un documento ya enviado, en su versión actual, sirve el PDF que se archivó al
 *   enviarlo (el mismo, con su huella). Si faltara, se vuelve a generar.
 * - Un borrador o una versión anterior se generan al momento y llevan marca de
 *   agua de BORRADOR: sirven para revisar, no para mandar.
 * - ?v=N pide una versión concreta.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const { id } = await params
  if (!esUuid(id)) return noEncontrado()
  const documento = await obtenerDocumento(id)
  if (!documento) return noEncontrado()

  const pedida = new URL(request.url).searchParams.get("v") ?? ""
  const numeroVersion = /^\d{1,6}$/.test(pedida) ? Number(pedida) : documento.versionActual
  const oficial = numeroVersion === documento.versionActual && documento.estado !== "borrador"

  if (oficial) {
    const version = await obtenerVersion(id, numeroVersion)
    const guardado = (await listarArchivosDocumento(id)).find(
      (a) => a.tipo === "pdf_generado" && a.versionId === version?.id
    )
    const completo = guardado ? await obtenerArchivo(guardado.id) : null
    if (completo) return respuestaDeArchivo(completo.datos, completo.nombre, "application/pdf", "inline")
  }

  const fecha = oficial && documento.enviadoEn ? claveDiaMadrid(documento.enviadoEn) : claveDiaMadrid(new Date())
  const evaluado = await evaluarDocumento(id, { numeroVersion, fecha })
  if (!evaluado) return noEncontrado()
  const generado = await generarPdf(evaluado.montado, {
    tipo: documento.tipo,
    servicio: documento.servicio,
    version: numeroVersion,
    validoHasta: documento.validoHasta,
    borrador: !oficial,
  })
  return respuestaDeArchivo(
    generado.bytes,
    `${documento.numero}-v${numeroVersion}${oficial ? "" : "-borrador"}.pdf`,
    "application/pdf",
    "inline"
  )
}

import { exigirAdmin } from "@/lib/admin/sesion"
import { guardarArchivo } from "@/lib/archivos/repo"
import { MAX_BYTES, esTipoSubida, validarArchivo } from "@/lib/archivos/validacion"
import { leerAutor } from "@/lib/clientes/validacion"
import { obtenerDocumento } from "@/lib/documentos/repo"
import { redirigir } from "@/lib/http/descarga"
import { esUuid } from "@/lib/reservas/validacion"

/**
 * Subida de un fichero al archivo de un cliente (contrato firmado, factura…).
 * Va como ruta y no como acción de formulario porque una acción tiene un tope de
 * 1 MB de cuerpo y un PDF firmado puede pesar más. Cuelga de /admin por la cookie
 * de sesión. Comprueba el contenido del fichero (PDF, PNG o JPEG) y no su nombre.
 */
export async function POST(request: Request) {
  await exigirAdmin()

  // Defensa añadida a SameSite=Lax: si el navegador dice de dónde viene, tiene que ser de aquí.
  const origen = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (origen && host) {
    let origenHost = ""
    try {
      origenHost = new URL(origen).host
    } catch {
      /* origen ilegible: se trata como distinto */
    }
    if (origenHost !== host) return new Response("Origen no permitido", { status: 403 })
  }

  // Corta antes de leer nada si ya se ve que pesa de más (el cuerpo lleva algo de sobra por los campos).
  const largo = Number(request.headers.get("content-length"))
  if (Number.isFinite(largo) && largo > MAX_BYTES + 64 * 1024) return redirigir("/admin/clientes?error=archivo-grande")

  let datos: FormData
  try {
    datos = await request.formData()
  } catch {
    return redirigir("/admin/clientes?error=servidor")
  }
  const texto = (campo: string) => {
    const v = datos.get(campo)
    return typeof v === "string" ? v.trim() : ""
  }

  const clienteId = texto("cliente_id")
  const documentoId = texto("documento_id")
  if (!esUuid(clienteId)) return redirigir("/admin/clientes?error=cliente-no-encontrado")
  const base = esUuid(documentoId) ? `/admin/documentos/${documentoId}` : `/admin/clientes/${clienteId}`

  const tipo = texto("tipo")
  if (!esTipoSubida(tipo)) return redirigir(`${base}?error=archivo-datos`)
  const autor = leerAutor(texto("hecho_por"))
  if (!autor) return redirigir(`${base}?error=hecho-por`)
  const fichero = datos.get("archivo")
  if (!(fichero instanceof File)) return redirigir(`${base}?error=archivo-vacio`)
  if (fichero.size > MAX_BYTES) return redirigir(`${base}?error=archivo-grande`)

  const contenido = new Uint8Array(await fichero.arrayBuffer())
  const valido = validarArchivo(fichero.name, contenido)
  if (!valido.ok) return redirigir(`${base}?error=${valido.error}`)

  try {
    let conservarHasta: string | null = null
    if (esUuid(documentoId)) {
      // El documento tiene que ser de ese cliente: no se cuelan archivos en la ficha de otro.
      const documento = await obtenerDocumento(documentoId)
      if (!documento || documento.clienteId !== clienteId) return redirigir("/admin/documentos?error=doc-no-encontrado")
      conservarHasta = documento.conservarHasta
    }
    await guardarArchivo(
      {
        clienteId,
        documentoId: esUuid(documentoId) ? documentoId : null,
        tipo,
        nombre: valido.nombre,
        mime: valido.mime,
        contenido,
        conservarHasta,
      },
      autor
    )
  } catch (error) {
    console.error("[admin] no se pudo archivar el fichero:", error)
    return redirigir(`${base}?error=servidor`)
  }
  return redirigir(`${base}?ok=archivo-subido`)
}

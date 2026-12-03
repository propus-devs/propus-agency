import "server-only"
import { enviarUno } from "@/lib/reservas/enviar"
import { contact, siteUrl } from "@/lib/site"
import { DIAS_REVISION } from "./altas"

/**
 * Aviso al equipo de que un cliente ha rellenado un enlace de alta. A propósito, SIN datos del
 * cliente (ni nombre ni NIF): los datos solo se ven en el admin. Usa las mismas variables que los
 * correos de reserva (RESEND_API_KEY, EMAIL_REMITENTE, EMAIL_AVISOS); sin la clave no se envía nada.
 * Pensado para llamarse dentro de `after()`: un fallo de correo no afecta al alta ya guardada.
 */
export async function avisarAltaRecibida(): Promise<void> {
  const clave = process.env.RESEND_API_KEY
  if (!clave) return
  const remitente = process.env.EMAIL_REMITENTE || `Propus <${contact.email}>`
  const avisos = process.env.EMAIL_AVISOS || contact.email
  const url = `${siteUrl}/admin/clientes/altas`
  const texto = [
    "Un cliente ha rellenado su enlace de alta.",
    "",
    `Revísalo en el panel: ${url}`,
    "",
    `Si nadie lo revisa, se borra solo a los ${DIAS_REVISION} días.`,
  ].join("\n")
  const html = `<p>Un cliente ha rellenado su enlace de alta.</p>
<p><a href="${url}">Revísalo en el panel</a>.</p>
<p style="color:#666">Si nadie lo revisa, se borra solo a los ${DIAS_REVISION} días.</p>`
  await enviarUno(clave, remitente, avisos, contact.email, { asunto: "Nueva alta de cliente por enlace", html, texto, adjuntos: [] }, "alta")
}

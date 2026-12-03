import { timingSafeEqual } from "node:crypto"
import { hayBaseDeDatos } from "@/lib/db"
import { purgarAltas } from "@/lib/clientes/altas-repo"
import { purgarCaducadas } from "@/lib/reservas/repo"

export const dynamic = "force-dynamic"

/**
 * POST /api/cron/purga — borra los datos que ya han cumplido su plazo (reservas
 * 30 días después de la llamada, bloqueos/huecos antiguos, enlaces de alta
 * caducados y altas sin revisar a los 30 días del envío), A MANO. Lo diario ya lo
 * hace el propio servidor cada 6 horas (`instrumentation.ts` → `lib/purga/programada.ts`)
 * y también el uso normal del admin y de la web; esta ruta sirve para lanzarlo
 * cuando se quiera o desde un programador externo:
 *
 *   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://propus.es/api/cron/purga
 *
 * Exige CRON_SECRET (24 caracteres o más). Sin él, la ruta responde 404: no hay
 * contraseña por defecto.
 */
export async function POST(request: Request) {
  const secreto = process.env.CRON_SECRET
  if (!secreto || secreto.length < 24) return new Response(null, { status: 404 })

  const esperado = Buffer.from(`Bearer ${secreto}`)
  const recibido = Buffer.from(request.headers.get("authorization") ?? "")
  if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) {
    return new Response(null, { status: 401 })
  }
  if (!hayBaseDeDatos()) return Response.json({ error: "sin-base-de-datos" }, { status: 503 })

  try {
    const reservas = await purgarCaducadas()
    const altas = await purgarAltas()
    return Response.json({ ok: true, ...reservas, altas }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[cron] no se pudo purgar:", error)
    return Response.json({ ok: false }, { status: 500 })
  }
}

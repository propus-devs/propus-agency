import "server-only"
import { purgarAltas } from "@/lib/clientes/altas-repo"
import { hayBaseDeDatos } from "@/lib/db"
import { purgarCaducadas } from "@/lib/reservas/repo"

/**
 * Borrado programado desde el propio servidor (lo arranca `instrumentation.ts`): un minuto
 * después de arrancar y, luego, cada 6 horas. Borra SOLO lo que ya cumplió su plazo: reservas
 * de llamadas (30 días), bloqueos y huecos cerrados antiguos, enlaces de alta caducados y altas
 * sin revisar (30 días). Nunca toca clientes, documentos ni archivos.
 *
 * Existe porque la versión de Easypanel en uso no programa scripts en una App. Así no hace falta
 * configurar nada fuera ni CRON_SECRET; `/api/cron/purga` sigue sirviendo para lanzarlo a mano.
 * El registro solo lleva cuántas filas se borraron (ningún dato personal): es la prueba, en los
 * registros de Easypanel, de que se ejecuta.
 */

export const PRIMERA_PASADA_MS = 60_000
export const CADA_MS = 6 * 3_600_000

const g = globalThis as typeof globalThis & { __propusPurgaProgramada?: boolean }

async function pasada(): Promise<void> {
  try {
    const { reservas, bloqueos } = await purgarCaducadas()
    const altas = await purgarAltas()
    console.log(`[purga] hecha: ${reservas} reservas, ${bloqueos} bloqueos y huecos, ${altas} altas`)
  } catch (error) {
    console.error("[purga] no se pudo purgar:", error instanceof Error ? error.message : "error")
  }
}

export function programarPurga(): void {
  // En `next build` no hay nada que borrar (ni debe abrirse la base).
  if (process.env.NEXT_PHASE === "phase-production-build") return
  if (!hayBaseDeDatos() || g.__propusPurgaProgramada) return
  g.__propusPurgaProgramada = true
  // unref: los temporizadores no mantienen vivo el proceso si el servidor se para.
  setTimeout(pasada, PRIMERA_PASADA_MS).unref()
  setInterval(pasada, CADA_MS).unref()
}

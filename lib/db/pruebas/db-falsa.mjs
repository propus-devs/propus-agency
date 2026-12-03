// Sustituto de lib/db para las pruebas: las mismas funciones sobre PGlite en memoria, con TODAS las
// migraciones reales aplicadas. Así las pruebas de los repositorios ejecutan el SQL de verdad
// (restricciones, índices únicos, transacciones…) y no una imitación.
import { PGlite } from "@electric-sql/pglite"
import { migraciones } from "../migraciones.ts"

export const db = new PGlite()
for (const migracion of migraciones) await db.exec(migracion.sql)

export function hayBaseDeDatos() {
  return true
}

export async function consulta(texto, valores = []) {
  return (await db.query(texto, valores)).rows
}

export async function transaccion(trabajo) {
  return db.transaction(async (tx) => trabajo(async (texto, valores = []) => (await tx.query(texto, valores)).rows))
}

export function esHuecoOcupado(error) {
  return typeof error === "object" && error !== null && error.code === "23P01"
}

// Activa los ganchos de ./hooks.mjs. Se importa al principio de una prueba de repositorio:
//
//   import "../db/pruebas/registrar.mjs"
//   const repo = await import("./repo.ts")          // ya con la base en memoria
//   const { db } = await import("../db/pruebas/db-falsa.mjs")
import { register } from "node:module"

register("./hooks.mjs", import.meta.url)

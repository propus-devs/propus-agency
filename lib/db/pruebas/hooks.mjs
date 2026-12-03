// Ganchos de resolución de módulos para probar los repositorios de datos desde Node, sin Next:
//  - "server-only" → un módulo vacío (en Next impide importar el módulo desde el navegador).
//  - "@/lib/db"    → la base PGlite en memoria de ./db-falsa.mjs, con las migraciones reales.
//  - "@/…"         → el proyecto, con extensión .ts.
//  - rutas relativas sin extensión → se prueban con .ts.
// Se activan con `import "…/lib/db/pruebas/registrar.mjs"` ANTES de importar el repositorio.
import { existsSync } from "node:fs"
import { fileURLToPath, pathToFileURL } from "node:url"
import path from "node:path"

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const RAIZ = path.resolve(AQUI, "../../..")
const DB_FALSA = pathToFileURL(path.join(AQUI, "db-falsa.mjs")).href

export async function resolve(specifier, context, siguiente) {
  if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }
  if (specifier === "@/lib/db" || specifier === "@/lib/db/index") return { url: DB_FALSA, shortCircuit: true }
  if (specifier.startsWith("@/")) {
    const base = path.join(RAIZ, specifier.slice(2))
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      if (existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true }
    }
  }
  if (specifier.startsWith(".") && !path.extname(specifier) && context.parentURL?.startsWith("file:")) {
    const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
    for (const ext of [".ts", "/index.ts"]) {
      if (existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true }
    }
  }
  return siguiente(specifier, context)
}

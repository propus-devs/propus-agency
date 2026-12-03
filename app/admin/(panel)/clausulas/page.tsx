import Link from "next/link"
import { Plus, Upload } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import EtiquetaEstado from "@/components/admin/EtiquetaEstado"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { buttonVariants } from "@/components/ui/button"
import { exigirAdmin } from "@/lib/admin/sesion"
import { listarClausulas, type Clausula } from "@/lib/clausulas/repo"
import { hayBaseDeDatos } from "@/lib/db"
import { cn } from "@/lib/utils"

/** Versiones agrupadas por código, la más nueva primero. */
function agrupar(todas: Clausula[]): Clausula[][] {
  const grupos = new Map<string, Clausula[]>()
  for (const c of todas) grupos.set(c.codigo, [...(grupos.get(c.codigo) ?? []), c])
  return [...grupos.values()]
}

export default async function PaginaClausulas({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await exigirAdmin()
  const { ok, error } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="clausulas" titulo="Cláusulas">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  const grupos = agrupar(await listarClausulas())

  return (
    <Pagina
      actual="clausulas"
      titulo="Cláusulas"
      descripcion="La biblioteca de textos fijos de los contratos. Los borradores sirven para montar documentos; para enviarlos, todas sus cláusulas tienen que estar validadas por el asesor."
    >
      <Aviso ok={ok} error={error} />

      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/admin/clausulas/importar" className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>
          <Upload aria-hidden />
          Importar paquete
        </Link>
        <Link href="/admin/clausulas/nueva" className={cn(buttonVariants({ size: "sm" }))}>
          <Plus aria-hidden />
          Nueva cláusula
        </Link>
      </div>

      <section aria-labelledby="titulo-lista" className="space-y-3">
        <h2 id="titulo-lista" className="font-heading text-lg font-medium">
          Biblioteca ({grupos.length})
        </h2>
        {grupos.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">
            Todavía no hay ninguna cláusula. Crea la primera con el código del playbook (RESP-01, PAG-02…).
          </p>
        ) : (
          <ul className="space-y-3">
            {grupos.map((versiones) => {
              const ultima = versiones[0]
              const vigente = versiones.find((v) => v.estado === "validada")
              return (
                <li key={ultima.codigo}>
                  <Link
                    href={`/admin/clausulas/${ultima.id}`}
                    className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-4 transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        <span className="mr-2 font-mono text-muted-foreground">{ultima.codigo}</span>
                        {ultima.titulo}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {versiones.length === 1 ? "1 versión" : `${versiones.length} versiones`}
                        {vigente && vigente.id !== ultima.id ? ` · en uso: la ${vigente.version}` : ""}
                        {!vigente ? " · ninguna validada todavía" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">v{ultima.version}</span>
                      <EtiquetaEstado estado={ultima.estado} />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </Pagina>
  )
}

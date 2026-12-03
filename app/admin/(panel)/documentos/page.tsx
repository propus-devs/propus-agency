import Link from "next/link"
import { Plus } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import EtiquetaEstadoDocumento from "@/components/admin/EtiquetaEstadoDocumento"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { buttonVariants } from "@/components/ui/button"
import { exigirAdmin } from "@/lib/admin/sesion"
import { hayBaseDeDatos } from "@/lib/db"
import { NOMBRE_SERVICIO, NOMBRE_TIPO } from "@/lib/documentos/modelo"
import { listarDocumentos } from "@/lib/documentos/repo"
import { formatearFechaCorta } from "@/lib/reservas/huecos"
import { cn } from "@/lib/utils"

export default async function PaginaDocumentos({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await exigirAdmin()
  const { ok, error } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="documentos" titulo="Documentos">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  const documentos = await listarDocumentos()

  return (
    <Pagina
      actual="documentos"
      titulo="Documentos"
      descripcion="Presupuestos, contratos y contratos de encargo del tratamiento, con su historial de versiones."
    >
      <Aviso ok={ok} error={error} />

      <div className="flex justify-end">
        <Link href="/admin/documentos/nuevo" className={cn(buttonVariants({ size: "sm" }))}>
          <Plus aria-hidden />
          Nuevo documento
        </Link>
      </div>

      <section aria-labelledby="titulo-lista" className="space-y-3">
        <h2 id="titulo-lista" className="font-heading text-lg font-medium">
          Los más recientes ({documentos.length})
        </h2>
        {documentos.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">
            Todavía no hay ningún documento. Crea un cliente y, desde aquí, su primer presupuesto o contrato.
          </p>
        ) : (
          <ul className="space-y-3">
            {documentos.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/admin/documentos/${d.id}`}
                  className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      <span className="mr-2 font-mono text-muted-foreground">{d.numero}</span>
                      {d.titulo}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.clienteNombre} · {NOMBRE_TIPO[d.tipo]} · {NOMBRE_SERVICIO[d.servicio]} · v{d.versionActual} ·{" "}
                      {formatearFechaCorta(d.creadoEn)}
                    </p>
                  </div>
                  <EtiquetaEstadoDocumento estado={d.estado} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Pagina>
  )
}

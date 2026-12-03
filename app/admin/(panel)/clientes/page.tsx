import Link from "next/link"
import { Link as LinkIcon, Plus } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { exigirAdmin } from "@/lib/admin/sesion"
import { contarRecibidas } from "@/lib/clientes/altas-repo"
import { listarClientes } from "@/lib/clientes/repo"
import { NOMBRE_TIPO_PERSONA } from "@/lib/clientes/validacion"
import { hayBaseDeDatos } from "@/lib/db"
import { cn } from "@/lib/utils"

export default async function PaginaClientes({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; q?: string }>
}) {
  await exigirAdmin()
  const { ok, error, q } = await searchParams
  const busqueda = (q ?? "").trim().slice(0, 100)

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="clientes" titulo="Clientes">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  const [clientes, recibidas] = await Promise.all([listarClientes(busqueda), contarRecibidas()])

  return (
    <Pagina
      actual="clientes"
      titulo="Clientes"
      descripcion="Las empresas y autónomos con los que firmáis presupuestos y contratos."
    >
      <Aviso ok={ok} error={error} />

      <div className="flex flex-wrap items-center gap-3">
        <form action="/admin/clientes" method="get" className="flex flex-1 items-center gap-2" role="search">
          <label htmlFor="q" className="sr-only">
            Buscar por nombre o NIF
          </label>
          <Input
            id="q"
            name="q"
            type="search"
            defaultValue={busqueda}
            placeholder="Buscar por nombre o NIF"
            maxLength={100}
            className="max-w-sm"
          />
          <Button type="submit" variant="outline" size="sm">
            Buscar
          </Button>
        </form>
        <Link href="/admin/clientes/altas" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          <LinkIcon aria-hidden />
          Altas por enlace{recibidas > 0 ? ` (${recibidas} por revisar)` : ""}
        </Link>
        <Link href="/admin/clientes/nuevo" className={cn(buttonVariants({ size: "sm" }))}>
          <Plus aria-hidden />
          Nuevo cliente
        </Link>
      </div>

      <section aria-labelledby="titulo-lista" className="space-y-3">
        <h2 id="titulo-lista" className="font-heading text-lg font-medium">
          {busqueda ? `Resultados para «${busqueda}»` : "Todos los clientes"} ({clientes.length})
        </h2>
        {clientes.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">
            {busqueda ? "Ningún cliente coincide con la búsqueda." : "Todavía no hay ningún cliente."}
          </p>
        ) : (
          <ul className="space-y-3">
            {clientes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/clientes/${c.id}`}
                  className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.nombreFiscal}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {c.nombreComercial && c.nombreComercial !== c.nombreFiscal
                        ? `${c.nombreComercial} · `
                        : ""}
                      {NOMBRE_TIPO_PERSONA[c.tipoPersona].split(" (")[0]}
                      {c.municipio ? ` · ${c.municipio}` : ""}
                    </p>
                  </div>
                  <p className="font-mono text-sm text-muted-foreground">{c.nif}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Pagina>
  )
}

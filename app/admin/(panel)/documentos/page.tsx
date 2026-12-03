import Link from "next/link"
import { Plus, Search } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import EtiquetaEstadoDocumento from "@/components/admin/EtiquetaEstadoDocumento"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { claseSelect } from "@/components/admin/campos"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { exigirAdmin } from "@/lib/admin/sesion"
import { hayBaseDeDatos } from "@/lib/db"
import {
  ESTADOS_DOCUMENTO,
  NOMBRE_ESTADO_DOCUMENTO,
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  SERVICIOS,
  TIPOS_DOCUMENTO,
  esEstado,
  esServicio,
  esTipo,
} from "@/lib/documentos/modelo"
import { listarDocumentos } from "@/lib/documentos/repo"
import { formatearFechaCorta } from "@/lib/reservas/huecos"
import { cn } from "@/lib/utils"

export default async function PaginaDocumentos({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; q?: string; estado?: string; tipo?: string; servicio?: string }>
}) {
  await exigirAdmin()
  const { ok, error, q, estado, tipo, servicio } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="documentos" titulo="Documentos">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  // Solo se usan los valores que existen: lo que venga raro en la URL se ignora.
  const filtro = {
    texto: (q ?? "").slice(0, 100),
    estado: estado && esEstado(estado) ? estado : undefined,
    tipo: tipo && esTipo(tipo) ? tipo : undefined,
    servicio: servicio && esServicio(servicio) ? servicio : undefined,
  }
  const filtrando = Boolean(filtro.texto.trim() || filtro.estado || filtro.tipo || filtro.servicio)
  const documentos = await listarDocumentos(filtro)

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

      <form method="get" role="search" className="vidrio flex flex-wrap items-end gap-3 rounded-xl border p-4">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="q" className="sr-only">
            Buscar
          </label>
          <Input id="q" name="q" defaultValue={filtro.texto} placeholder="Número, título o cliente…" maxLength={100} />
        </div>
        <select name="tipo" defaultValue={filtro.tipo ?? ""} aria-label="Tipo" className={`${claseSelect} w-40`}>
          <option value="">Todos los tipos</option>
          {TIPOS_DOCUMENTO.map((t) => (
            <option key={t} value={t}>
              {NOMBRE_TIPO[t]}
            </option>
          ))}
        </select>
        <select name="servicio" defaultValue={filtro.servicio ?? ""} aria-label="Servicio" className={`${claseSelect} w-40`}>
          <option value="">Todos los servicios</option>
          {SERVICIOS.map((s) => (
            <option key={s} value={s}>
              {NOMBRE_SERVICIO[s]}
            </option>
          ))}
        </select>
        <select name="estado" defaultValue={filtro.estado ?? ""} aria-label="Estado" className={`${claseSelect} w-36`}>
          <option value="">Todos los estados</option>
          {ESTADOS_DOCUMENTO.map((e) => (
            <option key={e} value={e}>
              {NOMBRE_ESTADO_DOCUMENTO[e]}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" variant="outline">
          <Search aria-hidden />
          Buscar
        </Button>
        {filtrando ? (
          <Link href="/admin/documentos" className="text-sm underline underline-offset-4 hover:text-primary">
            Quitar filtros
          </Link>
        ) : null}
      </form>

      <section aria-labelledby="titulo-lista" className="space-y-3">
        <h2 id="titulo-lista" className="font-heading text-lg font-medium">
          {filtrando ? `Resultados (${documentos.length})` : `Los más recientes (${documentos.length})`}
        </h2>
        {documentos.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">
            {filtrando
              ? "Ningún documento coincide con la búsqueda."
              : "Todavía no hay ningún documento. Crea un cliente y, desde aquí, su primer presupuesto o contrato."}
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
                      {d.origenNumero ? ` · desde ${d.origenNumero}` : ""}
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

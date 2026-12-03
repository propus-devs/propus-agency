import Link from "next/link"
import { notFound } from "next/navigation"
import { Plus } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import EtiquetaEstadoDocumento from "@/components/admin/EtiquetaEstadoDocumento"
import FormularioCliente from "@/components/admin/FormularioCliente"
import { ListaArchivos, SubirArchivo } from "@/components/admin/ListaArchivos"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { buttonVariants } from "@/components/ui/button"
import { exigirAdmin } from "@/lib/admin/sesion"
import { listarArchivosCliente } from "@/lib/archivos/repo"
import { listarEventosCliente, obtenerCliente } from "@/lib/clientes/repo"
import { valoresDeCliente } from "@/lib/clientes/validacion"
import { hayBaseDeDatos } from "@/lib/db"
import { NOMBRE_TIPO } from "@/lib/documentos/modelo"
import { listarDocumentos } from "@/lib/documentos/repo"
import { esUuid } from "@/lib/reservas/validacion"
import { formatearFechaCorta, formatearHora } from "@/lib/reservas/huecos"
import { cn } from "@/lib/utils"
import { guardarClienteAccion } from "../actions"

export default async function PaginaCliente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await exigirAdmin()
  const { id } = await params
  const { ok, error } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="clientes" titulo="Cliente">
        <SinBaseDeDatos />
      </Pagina>
    )
  }
  if (!esUuid(id)) notFound()
  const cliente = await obtenerCliente(id)
  if (!cliente) notFound()
  const [eventos, documentos, archivos] = await Promise.all([
    listarEventosCliente(id),
    listarDocumentos({ clienteId: id }),
    listarArchivosCliente(id),
  ])

  return (
    <Pagina actual="clientes" titulo={cliente.nombreFiscal} descripcion={`${cliente.nif} · cliente`}>
      <Link
        href="/admin/clientes"
        className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        ← Volver a los clientes
      </Link>
      <Aviso ok={ok} error={error} />

      <section aria-labelledby="titulo-documentos" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-documentos" className="font-heading text-lg font-medium">
            Documentos ({documentos.length})
          </h2>
          <Link
            href={`/admin/documentos/nuevo?cliente=${cliente.id}`}
            className={cn(buttonVariants({ size: "sm" }))}
          >
            <Plus aria-hidden />
            Nuevo documento
          </Link>
        </div>
        {documentos.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">
            Este cliente todavía no tiene presupuestos ni contratos.
          </p>
        ) : (
          <ul className="space-y-2">
            {documentos.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/admin/documentos/${d.id}`}
                  className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-muted/40"
                >
                  <span className="min-w-0">
                    <span className="mr-2 font-mono text-muted-foreground">{d.numero}</span>
                    {d.titulo}
                    <span className="text-muted-foreground">
                      {" "}
                      · {NOMBRE_TIPO[d.tipo]} · v{d.versionActual}
                    </span>
                  </span>
                  <EtiquetaEstadoDocumento estado={d.estado} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-archivo" className="space-y-3">
        <h2 id="titulo-archivo" className="font-heading text-lg font-medium">
          Archivo del cliente ({archivos.length})
        </h2>
        <p className="text-xs text-muted-foreground">
          Los PDF de los documentos enviados, los contratos firmados y las facturas. Viven en la base de datos de
          Propus, no se envían a ningún servicio externo.
        </p>
        <ListaArchivos archivos={archivos} />
        <SubirArchivo clienteId={cliente.id} id="subir-cliente" />
      </section>

      <FormularioCliente
        accion={guardarClienteAccion}
        inicial={valoresDeCliente(cliente)}
        id={cliente.id}
        textoBoton="Guardar cambios"
      />

      <section aria-labelledby="titulo-historial" className="space-y-3">
        <h2 id="titulo-historial" className="font-heading text-lg font-medium">
          Historial de la ficha
        </h2>
        {eventos.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">Sin movimientos.</p>
        ) : (
          <ul className="space-y-2">
            {eventos.map((e, i) => (
              <li key={i} className="vidrio rounded-xl border px-4 py-3 text-sm">
                <p>
                  <span className="font-medium">{e.evento === "creado" ? "Creado" : "Modificado"}</span> por{" "}
                  {e.hechoPor}
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatearFechaCorta(e.creadoEn)}, {formatearHora(e.creadoEn)}
                  </span>
                </p>
                {e.detalle ? <p className="text-muted-foreground">Cambió: {e.detalle}.</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Pagina>
  )
}

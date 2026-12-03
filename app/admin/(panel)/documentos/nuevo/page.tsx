import Link from "next/link"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { claseAyuda, claseEtiquetaBloque, claseSelect } from "@/components/admin/campos"
import { Input } from "@/components/ui/input"
import { exigirAdmin } from "@/lib/admin/sesion"
import { listarClientes } from "@/lib/clientes/repo"
import { hayBaseDeDatos } from "@/lib/db"
import {
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  SERVICIOS,
  TIPOS_DOCUMENTO,
} from "@/lib/documentos/modelo"
import { PLANTILLAS_SERIE } from "@/lib/documentos/catalogo"
import { listarPlantillas } from "@/lib/documentos/repo"
import { esUuid } from "@/lib/reservas/validacion"
import { crearDocumentoAccion } from "../actions"

export default async function PaginaNuevoDocumento({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; error?: string }>
}) {
  await exigirAdmin()
  const { cliente, error } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="documentos" titulo="Nuevo documento">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  const [clientes, plantillas] = await Promise.all([listarClientes(), listarPlantillas()])
  const preseleccionado = esUuid(cliente ?? "") ? cliente : undefined

  return (
    <Pagina
      actual="documentos"
      titulo="Nuevo documento"
      descripcion="Se crea como borrador. Después ajustas las cláusulas, los importes y los datos."
    >
      <Link
        href="/admin/documentos"
        className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        ← Volver a los documentos
      </Link>
      <Aviso error={error} />

      {clientes.length === 0 ? (
        <p className="vidrio rounded-xl border p-5 text-sm">
          Antes hace falta un cliente.{" "}
          <Link href="/admin/clientes/nuevo" className="underline underline-offset-4">
            Crear el primero
          </Link>
          .
        </p>
      ) : (
        <form action={crearDocumentoAccion} className="vidrio space-y-5 rounded-xl border p-5 sm:p-6">
          <div className="space-y-1.5">
            <label htmlFor="cliente_id" className={claseEtiquetaBloque}>
              Cliente
            </label>
            <select
              id="cliente_id"
              name="cliente_id"
              required
              defaultValue={preseleccionado ?? ""}
              className={claseSelect}
            >
              <option value="" disabled>
                Elige un cliente…
              </option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombreFiscal} · {c.nif}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="tipo" className={claseEtiquetaBloque}>
                Tipo de documento
              </label>
              <select id="tipo" name="tipo" required defaultValue="presupuesto" className={claseSelect}>
                {TIPOS_DOCUMENTO.map((t) => (
                  <option key={t} value={t}>
                    {NOMBRE_TIPO[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="servicio" className={claseEtiquetaBloque}>
                Servicio
              </label>
              <select id="servicio" name="servicio" required defaultValue="autoclinic" className={claseSelect}>
                {SERVICIOS.map((s) => (
                  <option key={s} value={s}>
                    {NOMBRE_SERVICIO[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plantilla_id" className={claseEtiquetaBloque}>
              Partir de una plantilla (opcional)
            </label>
            <select id="plantilla_id" name="plantilla_id" defaultValue="" className={claseSelect}>
              <option value="">Sin plantilla: empiezo en blanco</option>
              <optgroup label="De serie">
                {PLANTILLAS_SERIE.map((p) => (
                  <option key={p.id} value={`serie:${p.id}`}>
                    {p.nombre}
                  </option>
                ))}
              </optgroup>
              {plantillas.length > 0 ? (
                <optgroup label="Guardadas">
                  {plantillas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} · {NOMBRE_TIPO[p.tipo]} · {NOMBRE_SERVICIO[p.servicio]}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
            <p className={claseAyuda}>
              Una plantilla pone las cláusulas en su orden (la versión validada de cada una o, si aún no la hay, su
              borrador) y rellena de entrada importes y datos, todo editable. Las «de serie» ya dicen su tipo y
              servicio (mandan sobre lo elegido arriba); las tuyas se guardan desde cualquier documento.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="titulo" className={claseEtiquetaBloque}>
              Título (opcional)
            </label>
            <Input id="titulo" name="titulo" maxLength={200} placeholder="Si lo dejas vacío, se pone uno por defecto" />
          </div>

          <div className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-5">
            <CampoAutor />
            <BotonEnviar pendiente="Creando…">Crear borrador</BotonEnviar>
          </div>
        </form>
      )}
    </Pagina>
  )
}

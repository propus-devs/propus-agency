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
import { PLANTILLAS_SERIE, tarifasDe } from "@/lib/documentos/catalogo"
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
  const tarifasRuralProp = tarifasDe("ruralprop")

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

          <fieldset className="space-y-4 rounded-lg border border-border/60 p-4">
            <legend className="px-1 text-sm font-medium">Plan de RuralProp (opcional)</legend>
            <p className={claseAyuda}>
              Elige el alta y la cuota por separado: pueden ser de planes distintos, o llevar solo una de las dos. Si
              eliges algo, el documento pasa a ser de RuralProp y estas partidas sustituyen a las de la plantilla. El
              precio propio sustituye al de lista (para un cliente al que se le hace un precio). Después se edita todo
              en el documento.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="rp_alta" className={claseEtiquetaBloque}>
                  Alta (pago único)
                </label>
                <select id="rp_alta" name="rp_alta" defaultValue="" className={claseSelect}>
                  <option value="">Sin alta</option>
                  {tarifasRuralProp
                    .filter((t) => t.grupo === "alta")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                </select>
                <Input
                  id="rp_alta_precio"
                  name="rp_alta_precio"
                  inputMode="decimal"
                  maxLength={12}
                  aria-label="Precio propio del alta, en euros (opcional)"
                  placeholder="Precio propio del alta en € (opcional)"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rp_cuota" className={claseEtiquetaBloque}>
                  Cuota (mensual o anual)
                </label>
                <select id="rp_cuota" name="rp_cuota" defaultValue="" className={claseSelect}>
                  <option value="">Sin cuota</option>
                  {tarifasRuralProp
                    .filter((t) => t.grupo === "cuota")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                </select>
                <Input
                  id="rp_cuota_precio"
                  name="rp_cuota_precio"
                  inputMode="decimal"
                  maxLength={12}
                  aria-label="Precio propio de la cuota, en euros (opcional)"
                  placeholder="Precio propio de la cuota en € (opcional)"
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className={claseEtiquetaBloque}>Extras</p>
              {tarifasRuralProp
                .filter((t) => t.grupo === "extra")
                .map((t) => (
                  <label key={t.id} htmlFor={`rp_extra_${t.id}`} className="flex items-center gap-2 text-sm">
                    <input
                      id={`rp_extra_${t.id}`}
                      type="checkbox"
                      name="rp_extra"
                      value={t.id}
                      className="size-4 accent-primary"
                    />
                    {t.nombre}
                  </label>
                ))}
            </div>
          </fieldset>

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

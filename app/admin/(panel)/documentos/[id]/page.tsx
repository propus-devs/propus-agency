import Link from "next/link"
import { notFound } from "next/navigation"
import { FileDown } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import EditorDocumento, { type ClausulaEditor } from "@/components/admin/EditorDocumento"
import EtiquetaEstadoDocumento from "@/components/admin/EtiquetaEstadoDocumento"
import { ListaArchivos, SubirArchivo } from "@/components/admin/ListaArchivos"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import VistaPreviaDocumento from "@/components/admin/VistaPreviaDocumento"
import { claseAyuda, claseEtiquetaBloque, claseSelect } from "@/components/admin/campos"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { textoError } from "@/lib/admin/mensajes"
import { exigirAdmin } from "@/lib/admin/sesion"
import { listarArchivosDocumento } from "@/lib/archivos/repo"
import { extraerVariables } from "@/lib/clausulas/validacion"
import { hayBaseDeDatos } from "@/lib/db"
import {
  NOMBRE_ESTADO_DOCUMENTO,
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  transicionesDe,
  variablesManuales,
} from "@/lib/documentos/modelo"
import { valoresDeContenido, valoresDePartida } from "@/lib/documentos/montaje"
import { listarEventos, listarVersiones, obtenerDocumento } from "@/lib/documentos/repo"
import { clausulasParaEditor, evaluarDocumento } from "@/lib/documentos/servicio"
import { claveDiaMadrid, formatearFechaCorta, formatearHora } from "@/lib/reservas/huecos"
import { esUuid } from "@/lib/reservas/validacion"
import { cn } from "@/lib/utils"
import { tarifasDe } from "@/lib/documentos/catalogo"
import {
  ayudaIaAccion,
  cambiarEstadoAccion,
  crearDesdeAccion,
  guardarDocumentoAccion,
  guardarPlantillaAccion,
} from "../actions"

const NOMBRE_EVENTO: Record<string, string> = {
  creado: "Creado",
  version: "Versión guardada",
  enviado: "Enviado",
  aceptado: "Aceptado",
  firmado: "Firmado",
  rechazado: "Rechazado",
  caducado: "Caducado",
  anulado: "Anulado",
}

/** «25 nov, 11:30» a partir de un instante. */
function cuando(d: Date): string {
  return `${formatearFechaCorta(d)}, ${formatearHora(d)}`
}

/** «2026-12-25» → «25/12/2026». */
function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-")
  return `${d}/${m}/${a}`
}

export default async function PaginaDocumento({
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
      <Pagina actual="documentos" titulo="Documento">
        <SinBaseDeDatos />
      </Pagina>
    )
  }
  if (!esUuid(id)) notFound()
  const documento = await obtenerDocumento(id)
  if (!documento) notFound()

  const esBorrador = documento.estado === "borrador"
  // En un documento enviado, el día del PDF es el del envío; en un borrador, el de hoy.
  const fecha = !esBorrador && documento.enviadoEn ? claveDiaMadrid(documento.enviadoEn) : claveDiaMadrid(new Date())
  const evaluado = await evaluarDocumento(id, { fecha })
  if (!evaluado) notFound()
  const { version, montado, problemas, cliente } = evaluado
  // Un mismo aviso (p. ej. «cláusula sin validar») se junta en una línea con todos sus detalles.
  const avisosAgrupados = [...Map.groupBy(problemas, (p) => p.codigo)].map(([codigo, lista]) => ({
    codigo,
    detalle: lista
      .map((p) => p.detalle)
      .filter(Boolean)
      .join(", "),
  }))

  const [versiones, eventos, archivos, disponibles] = await Promise.all([
    listarVersiones(id),
    listarEventos(id),
    listarArchivosDocumento(id),
    esBorrador ? clausulasParaEditor(version) : Promise.resolve([]),
  ])
  const clausulasEditor: ClausulaEditor[] = disponibles.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    version: c.version,
    titulo: c.titulo,
    estado: c.estado,
    variables: variablesManuales(extraerVariables(c.texto)),
  }))
  const siguientes = transicionesDe(documento.tipo, documento.estado)
  const hayFirmado = archivos.some((a) => a.tipo === "pdf_firmado")

  return (
    <Pagina
      actual="documentos"
      titulo={documento.titulo || "Documento sin título"}
      descripcion={`${documento.numero} · ${NOMBRE_TIPO[documento.tipo]} · ${NOMBRE_SERVICIO[documento.servicio]} · versión ${documento.versionActual}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/documentos"
          className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          ← Volver a los documentos
        </Link>
        <EtiquetaEstadoDocumento estado={documento.estado} />
        <Link
          href={`/admin/clientes/${documento.clienteId}`}
          className="text-sm underline underline-offset-4 hover:text-primary"
        >
          {documento.clienteNombre}
        </Link>
        {documento.origenId && documento.origenNumero ? (
          <Link
            href={`/admin/documentos/${documento.origenId}`}
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-primary"
          >
            Nace de {documento.origenNumero}
          </Link>
        ) : null}
      </div>
      <Aviso ok={ok} error={error} />

      {/* Estado y acciones */}
      <section aria-labelledby="titulo-estado" className="vidrio space-y-4 rounded-xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-estado" className="font-heading text-lg font-medium">
            {esBorrador ? "Antes de enviar" : "Estado del documento"}
          </h2>
          <a
            href={`/admin/documentos/${documento.id}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <FileDown aria-hidden />
            {esBorrador ? "Ver borrador en PDF" : "Ver PDF"}
          </a>
        </div>

        {esBorrador ? (
          <>
            {problemas.length === 0 ? (
              <p
                role="status"
                className="rounded-lg border border-brand-emerald/40 bg-brand-emerald/10 px-4 py-3 text-sm text-brand-emerald"
              >
                Todo listo: las cláusulas están validadas y no falta ningún dato. Revisa la vista previa y, si está
                bien, márcalo como enviado.
              </p>
            ) : (
              <ul className="space-y-1.5 rounded-lg border border-border/60 bg-muted/30 px-4 py-3 text-sm">
                {avisosAgrupados.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-destructive" />
                    <span>
                      {textoError(p.codigo) ?? "Hay algo pendiente."}
                      {p.detalle ? <span className="font-mono text-muted-foreground"> ({p.detalle})</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
              <form action={cambiarEstadoAccion} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={documento.id} />
                <input type="hidden" name="estado" value="enviado" />
                <CampoAutor id="autor-enviar" />
                <BotonEnviar disabled={problemas.length > 0} pendiente="Enviando…">
                  Marcar como enviado
                </BotonEnviar>
              </form>
              <form action={cambiarEstadoAccion} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={documento.id} />
                <input type="hidden" name="estado" value="anulado" />
                <CampoAutor id="autor-anular" />
                <BotonEnviar variant="outline" pendiente="Anulando…">
                  Anular
                </BotonEnviar>
              </form>
            </div>
            <p className={claseAyuda}>
              «Enviado» congela el documento: ya no se edita, y el PDF se guarda en el archivo del cliente tal como sale
              ahora. Esta pantalla no manda nada por correo: el PDF lo envías tú.
            </p>
          </>
        ) : (
          <>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {documento.enviadoEn ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Enviado:</dt>
                  <dd>{cuando(documento.enviadoEn)}</dd>
                </div>
              ) : null}
              {documento.validoHasta ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Válido hasta:</dt>
                  <dd>{fechaLarga(documento.validoHasta)}</dd>
                </div>
              ) : null}
              {documento.aceptadoEn ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Aceptado:</dt>
                  <dd>{cuando(documento.aceptadoEn)}</dd>
                </div>
              ) : null}
              {documento.firmadoEn ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Firmado:</dt>
                  <dd>{cuando(documento.firmadoEn)}</dd>
                </div>
              ) : null}
              {documento.conservarHasta ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Conservar hasta:</dt>
                  <dd>
                    {fechaLarga(documento.conservarHasta)}{" "}
                    <span className="text-xs text-muted-foreground">(sólo un cálculo: no se borra nada solo)</span>
                  </dd>
                </div>
              ) : null}
            </dl>

            {siguientes.length > 0 ? (
              <form action={cambiarEstadoAccion} className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-4">
                <input type="hidden" name="id" value={documento.id} />
                <div className="space-y-1.5">
                  <label htmlFor="estado" className={claseEtiquetaBloque}>
                    Cambiar a
                  </label>
                  <select id="estado" name="estado" required defaultValue="" className={`${claseSelect} w-44`}>
                    <option value="" disabled>
                      Elige…
                    </option>
                    {siguientes.map((s) => (
                      <option key={s} value={s}>
                        {NOMBRE_ESTADO_DOCUMENTO[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="detalle" className={claseEtiquetaBloque}>
                    Nota (opcional)
                  </label>
                  <Input id="detalle" name="detalle" maxLength={200} className="w-64" />
                </div>
                <CampoAutor id="autor-estado" />
                <BotonEnviar pendiente="Cambiando…">Cambiar estado</BotonEnviar>
                {documento.tipo !== "presupuesto" && documento.estado === "enviado" && !hayFirmado ? (
                  <p className={`${claseAyuda} w-full`}>
                    Para marcarlo como firmado, archiva antes el PDF firmado (más abajo, en «Archivos del documento»).
                  </p>
                ) : null}
              </form>
            ) : null}
          </>
        )}
      </section>

      {/* Editor (borrador) */}
      {esBorrador ? (
        <EditorDocumento
          accion={guardarDocumentoAccion}
          documentoId={documento.id}
          versionBase={documento.versionActual}
          tipo={documento.tipo}
          inicial={valoresDeContenido(version.contenido)}
          clausulas={clausulasEditor}
          tarifas={tarifasDe(documento.servicio).map((t) => ({
            id: t.id,
            nombre: t.nombre,
            valores: valoresDePartida(t.partida),
          }))}
          ia={{ disponible: Boolean((process.env.ANTHROPIC_API_KEY ?? "").trim()), accion: ayudaIaAccion }}
        />
      ) : null}

      {/* Vista previa de lo guardado */}
      <section aria-labelledby="titulo-vista" className="space-y-3">
        <h2 id="titulo-vista" className="font-heading text-lg font-medium">
          {esBorrador ? "Vista previa de la versión guardada" : "Contenido"}
        </h2>
        <VistaPreviaDocumento montado={montado} />
      </section>

      {/* Archivos */}
      <section aria-labelledby="titulo-archivos" className="space-y-3">
        <h2 id="titulo-archivos" className="font-heading text-lg font-medium">
          Archivos del documento
        </h2>
        <ListaArchivos archivos={archivos} />
        <SubirArchivo clienteId={cliente.id} documentoId={documento.id} id="subir-doc" />
      </section>

      {/* Crear otro documento a partir de este */}
      <section aria-labelledby="titulo-desde" className="space-y-3">
        <h2 id="titulo-desde" className="font-heading text-lg font-medium">
          Crear otro a partir de este
        </h2>
        <div className="vidrio space-y-4 rounded-xl border p-4">
          {documento.tipo === "presupuesto" && documento.estado === "aceptado" ? (
            <form action={crearDesdeAccion} className="flex flex-wrap items-end gap-4">
              <input type="hidden" name="id" value={documento.id} />
              <input type="hidden" name="tipo" value="contrato" />
              <CampoAutor id="autor-contrato" />
              <BotonEnviar pendiente="Creando…">Crear el contrato desde este presupuesto</BotonEnviar>
            </form>
          ) : null}
          <form action={crearDesdeAccion} className="flex flex-wrap items-end gap-4">
            <input type="hidden" name="id" value={documento.id} />
            <input type="hidden" name="tipo" value={documento.tipo} />
            <CampoAutor id="autor-duplicar" />
            <BotonEnviar variant="outline" pendiente="Duplicando…">
              Duplicar como borrador nuevo
            </BotonEnviar>
          </form>
          <p className={claseAyuda}>
            El nuevo documento es un borrador con número propio, para el mismo cliente y servicio, con las mismas
            cláusulas, importes, datos y notas de la versión actual. Este no cambia.
            {documento.tipo === "presupuesto" && documento.estado !== "aceptado"
              ? " El contrato se crea desde aquí cuando el presupuesto esté aceptado."
              : ""}
          </p>
        </div>
      </section>

      {/* Plantilla */}
      {version.contenido.clausulas.length > 0 || version.contenido.partidas.length > 0 ? (
        <section aria-labelledby="titulo-plantilla" className="space-y-3">
          <h2 id="titulo-plantilla" className="font-heading text-lg font-medium">
            Guardar como plantilla
          </h2>
          <form action={guardarPlantillaAccion} className="vidrio flex flex-wrap items-end gap-4 rounded-xl border p-4">
            <input type="hidden" name="id" value={documento.id} />
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="nombre-plantilla" className={claseEtiquetaBloque}>
                Nombre de la plantilla
              </label>
              <Input id="nombre-plantilla" name="nombre" required maxLength={80} className="w-72" />
            </div>
            <BotonEnviar pendiente="Guardando…" variant="outline">
              Guardar plantilla
            </BotonEnviar>
            <p className={`${claseAyuda} w-full`}>
              Guarda las cláusulas (por código y en este orden), los importes, los datos de las cláusulas, las notas y el
              IVA, para el tipo y servicio de este documento. Los datos del cliente no se guardan.
            </p>
          </form>
        </section>
      ) : null}

      {/* Versiones */}
      <section aria-labelledby="titulo-versiones" className="space-y-3">
        <h2 id="titulo-versiones" className="font-heading text-lg font-medium">
          Versiones ({versiones.length})
        </h2>
        <ul className="space-y-2">
          {versiones.map((v) => (
            <li key={v.id} className="vidrio flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border px-4 py-3 text-sm">
              <span className="font-mono text-muted-foreground">v{v.numero}</span>
              <span className="min-w-0 flex-1">
                {v.notaCambio || "Sin nota"}
                <span className="text-muted-foreground">
                  {" "}
                  · {v.hechoPor} · {cuando(v.creadoEn)}
                </span>
              </span>
              <a
                href={`/admin/documentos/${documento.id}/pdf?v=${v.numero}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs underline underline-offset-4 hover:text-primary"
              >
                PDF{v.numero === documento.versionActual && !esBorrador ? "" : " (borrador)"}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Historial */}
      <section aria-labelledby="titulo-historial" className="space-y-3">
        <h2 id="titulo-historial" className="font-heading text-lg font-medium">
          Historial
        </h2>
        <ul className="space-y-2">
          {eventos.map((e, i) => (
            <li key={i} className="vidrio rounded-xl border px-4 py-3 text-sm">
              <span className="font-medium">{NOMBRE_EVENTO[e.evento] ?? e.evento}</span> por {e.hechoPor}
              <span className="text-muted-foreground"> · {cuando(e.creadoEn)}</span>
              {e.detalle ? <p className="text-muted-foreground">{e.detalle}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </Pagina>
  )
}

import Link from "next/link"
import { notFound } from "next/navigation"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import EtiquetaEstado from "@/components/admin/EtiquetaEstado"
import FormularioClausula from "@/components/admin/FormularioClausula"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { claseAyuda, claseEtiquetaBloque } from "@/components/admin/campos"
import { Input } from "@/components/ui/input"
import { exigirAdmin } from "@/lib/admin/sesion"
import { eventosDe, obtenerClausula, versionesDe } from "@/lib/clausulas/repo"
import { extraerVariables } from "@/lib/clausulas/validacion"
import { hayBaseDeDatos } from "@/lib/db"
import { claveDiaMadrid, formatearFechaCorta, formatearHora } from "@/lib/reservas/huecos"
import { esUuid } from "@/lib/reservas/validacion"
import { cn } from "@/lib/utils"
import {
  guardarClausulaAccion,
  nuevaVersionAccion,
  retirarClausulaAccion,
  validarClausulaAccion,
} from "../actions"

const NOMBRE_EVENTO: Record<string, string> = {
  creada: "Creada",
  editada: "Editada",
  validada: "Validada",
  retirada: "Retirada",
}

/** «2026-11-25» → «25/11/2026». */
function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-")
  return `${d}/${m}/${a}`
}

export default async function PaginaClausula({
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
      <Pagina actual="clausulas" titulo="Cláusula">
        <SinBaseDeDatos />
      </Pagina>
    )
  }
  if (!esUuid(id)) notFound()
  const clausula = await obtenerClausula(id)
  if (!clausula) notFound()
  const [versiones, eventos] = await Promise.all([versionesDe(clausula.codigo), eventosDe(clausula.codigo)])
  const variables = extraerVariables(clausula.texto)
  const hoy = claveDiaMadrid(new Date())

  return (
    <Pagina
      actual="clausulas"
      titulo={`${clausula.codigo} · ${clausula.titulo}`}
      descripcion={`Versión ${clausula.version}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/clausulas"
          className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          ← Volver a las cláusulas
        </Link>
        <EtiquetaEstado estado={clausula.estado} />
      </div>
      <Aviso ok={ok} error={error} />

      {clausula.estado === "borrador" ? (
        <>
          <FormularioClausula
            accion={guardarClausulaAccion}
            inicial={{ codigo: clausula.codigo, titulo: clausula.titulo, texto: clausula.texto }}
            id={clausula.id}
            codigoFijo={clausula.codigo}
            textoBoton="Guardar borrador"
          />

          <section aria-labelledby="titulo-validar" className="vidrio space-y-4 rounded-xl border p-5 sm:p-6">
            <div className="space-y-1">
              <h2 id="titulo-validar" className="font-heading text-lg font-medium">
                Validar esta versión
              </h2>
              <p className={claseAyuda}>
                Se valida el texto que está <strong>guardado</strong>, no lo que haya a medio escribir arriba. Una vez
                validada ya no se edita: los cambios van en una versión nueva. Hace falta que el asesor la haya
                revisado.
              </p>
            </div>
            <form action={validarClausulaAccion} className="flex flex-wrap items-end gap-4">
              <input type="hidden" name="id" value={clausula.id} />
              <div className="space-y-1.5">
                <label htmlFor="validada_por" className={claseEtiquetaBloque}>
                  Validada por (asesor o gestoría)
                </label>
                <Input id="validada_por" name="validada_por" required maxLength={120} className="w-64" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="validada_en" className={claseEtiquetaBloque}>
                  Fecha de la validación
                </label>
                <Input id="validada_en" name="validada_en" type="date" required defaultValue={hoy} max={hoy} />
              </div>
              <CampoAutor id="autor-validar" />
              <BotonEnviar pendiente="Validando…">Validar</BotonEnviar>
            </form>
          </section>
        </>
      ) : (
        <>
          <section aria-labelledby="titulo-texto" className="vidrio space-y-3 rounded-xl border p-5 sm:p-6">
            <h2 id="titulo-texto" className="font-heading text-lg font-medium">
              Texto
            </h2>
            {clausula.validadaEn ? (
              <p className={claseAyuda}>
                Validada por {clausula.validadaPor} el {fechaLarga(clausula.validadaEn)}.
              </p>
            ) : null}
            <pre className="font-mono text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap">
              {clausula.texto}
            </pre>
          </section>

          <section aria-labelledby="titulo-acciones" className="vidrio space-y-4 rounded-xl border p-5 sm:p-6">
            <h2 id="titulo-acciones" className="font-heading text-lg font-medium">
              Cambiarla
            </h2>
            <p className={claseAyuda}>
              Esta versión no se edita. Para cambiar el texto se crea una versión nueva (empieza como borrador, con
              este mismo texto) y hay que validarla otra vez. Los documentos ya hechos conservan la versión con la que
              se hicieron.
            </p>
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              <form action={nuevaVersionAccion} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={clausula.id} />
                <CampoAutor id="autor-version" />
                <BotonEnviar pendiente="Creando…">Crear versión nueva</BotonEnviar>
              </form>
              {clausula.estado === "validada" ? (
                <form action={retirarClausulaAccion} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={clausula.id} />
                  <CampoAutor id="autor-retirar" />
                  <BotonEnviar variant="outline" pendiente="Retirando…">
                    Retirar
                  </BotonEnviar>
                </form>
              ) : null}
            </div>
          </section>
        </>
      )}

      {variables.length > 0 ? (
        <p className={claseAyuda}>
          Variables del texto guardado:{" "}
          {variables.map((v) => (
            <code key={v} className="mr-1.5 rounded bg-muted px-1.5 py-0.5 font-mono">{`{{${v}}}`}</code>
          ))}
        </p>
      ) : null}

      <section aria-labelledby="titulo-versiones" className="space-y-3">
        <h2 id="titulo-versiones" className="font-heading text-lg font-medium">
          Versiones de {clausula.codigo}
        </h2>
        <ul className="space-y-2">
          {versiones.map((v) => (
            <li key={v.id}>
              <Link
                href={`/admin/clausulas/${v.id}`}
                aria-current={v.id === clausula.id ? "page" : undefined}
                className={cn(
                  "vidrio flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-muted/40",
                  v.id === clausula.id && "ring-1 ring-primary/50"
                )}
              >
                <span>
                  <span className="mr-2 font-mono text-muted-foreground">v{v.version}</span>
                  {v.titulo}
                </span>
                <EtiquetaEstado estado={v.estado} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-historial" className="space-y-3">
        <h2 id="titulo-historial" className="font-heading text-lg font-medium">
          Historial
        </h2>
        <ul className="space-y-2">
          {eventos.map((e, i) => (
            <li key={i} className="vidrio rounded-xl border px-4 py-3 text-sm">
              <p>
                <span className="font-medium">{NOMBRE_EVENTO[e.evento] ?? e.evento}</span>{" "}
                <span className="font-mono text-muted-foreground">v{e.version}</span> por {e.hechoPor}
                <span className="text-muted-foreground">
                  {" "}
                  · {formatearFechaCorta(e.creadoEn)}, {formatearHora(e.creadoEn)}
                </span>
              </p>
              {e.detalle ? <p className="text-muted-foreground">{e.detalle}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </Pagina>
  )
}

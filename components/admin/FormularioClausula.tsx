"use client"

import { useActionState } from "react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import { claseAyuda, claseEtiquetaBloque, claseTextarea } from "@/components/admin/campos"
import { Input } from "@/components/ui/input"
import { ESTADO_INICIAL, type EstadoClausulaForm } from "@/lib/clausulas/estado"
import { MAX_TEXTO, MAX_TITULO, type ValoresClausula } from "@/lib/clausulas/validacion"

type Accion = (anterior: EstadoClausulaForm, datos: FormData) => Promise<EstadoClausulaForm>

/**
 * Alta de una cláusula nueva o edición del texto de un borrador. Si el servidor
 * rechaza algo devuelve lo escrito y aquí se vuelve a pintar tal cual: un texto
 * legal largo no se puede perder por un error de validación.
 */
export default function FormularioClausula({
  accion,
  inicial,
  id,
  codigoFijo,
  textoBoton,
}: {
  accion: Accion
  inicial?: ValoresClausula
  /** Solo al editar: la versión que se guarda. */
  id?: string
  /** Solo al editar: el código no se cambia. */
  codigoFijo?: string
  textoBoton: string
}) {
  const [estado, ejecutar] = useActionState(accion, ESTADO_INICIAL)
  const v = estado.valores ?? inicial ?? {}

  return (
    <form key={estado.intento} action={ejecutar} className="vidrio space-y-5 rounded-xl border p-5 sm:p-6">
      <Aviso error={estado.error} />
      {id ? <input type="hidden" name="id" value={id} /> : null}

      <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="space-y-1.5">
          <label htmlFor="codigo" className={claseEtiquetaBloque}>
            Código
          </label>
          {codigoFijo ? (
            <p className="flex h-9 items-center rounded-md border border-border/60 bg-muted/30 px-2.5 font-mono text-sm">
              {codigoFijo}
            </p>
          ) : (
            <Input
              id="codigo"
              name="codigo"
              defaultValue={v.codigo ?? ""}
              placeholder="RESP-01"
              required
              maxLength={9}
              autoComplete="off"
              className="font-mono uppercase"
            />
          )}
          {codigoFijo ? null : <p className={claseAyuda}>El del playbook legal.</p>}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="titulo" className={claseEtiquetaBloque}>
            Título
          </label>
          <Input id="titulo" name="titulo" defaultValue={v.titulo ?? ""} required maxLength={MAX_TITULO} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="texto" className={claseEtiquetaBloque}>
          Texto
        </label>
        <textarea
          id="texto"
          name="texto"
          defaultValue={v.texto ?? ""}
          maxLength={MAX_TEXTO}
          rows={16}
          className={`${claseTextarea} min-h-64 font-mono text-[0.8125rem] leading-relaxed`}
          placeholder="El texto tal como lo ha redactado o validado el asesor."
        />
        <p className={claseAyuda}>
          Lo que cambia de un contrato a otro se escribe como variable, con dos llaves y en minúsculas:{" "}
          <code className="font-mono">{"{{plazo_dias}}"}</code>. Se rellena al montar cada documento. Un borrador puede
          estar a medias; para validarlo tiene que tener texto.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-5">
        <CampoAutor valor={v.hecho_por ?? ""} />
        <BotonEnviar>{textoBoton}</BotonEnviar>
      </div>
    </form>
  )
}

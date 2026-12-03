"use client"

import Link from "next/link"
import { useActionState } from "react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import { claseAyuda, claseEtiquetaBloque, claseTextarea } from "@/components/admin/campos"
import type { EstadoImportacion } from "@/app/admin/(panel)/clausulas/actions"

type Accion = (anterior: EstadoImportacion, datos: FormData) => Promise<EstadoImportacion>

function Lista({ titulo, codigos }: { titulo: string; codigos: string[] }) {
  if (codigos.length === 0) return null
  return (
    <p>
      <span className="font-medium">
        {titulo} ({codigos.length}):
      </span>{" "}
      <span className="font-mono text-xs">{codigos.join(", ")}</span>
    </p>
  )
}

/**
 * Pegar un paquete de cláusulas en markdown y meterlo en la biblioteca como
 * borradores. Si algo falla, lo pegado se conserva.
 */
export default function FormularioImportar({ accion }: { accion: Accion }) {
  const [estado, ejecutar] = useActionState(accion, { intento: 0 })
  const r = estado.resumen

  return (
    <div className="space-y-5">
      {r ? (
        <div
          role="status"
          className="space-y-2 rounded-xl border border-brand-emerald/40 bg-brand-emerald/10 p-4 text-sm"
        >
          <p className="font-medium">Importación hecha. Todo entra como borrador: nada queda validado.</p>
          <Lista titulo="Nuevas" codigos={r.creadas} />
          <Lista titulo="Borradores actualizados" codigos={r.actualizadas} />
          <Lista titulo="Versión nueva sobre una validada" codigos={r.nuevasVersiones} />
          <Lista titulo="Sin cambios" codigos={r.sinCambios} />
          <Link href="/admin/clausulas" className="inline-block underline underline-offset-4">
            Ver la biblioteca
          </Link>
        </div>
      ) : null}

      {estado.avisos && estado.avisos.length > 0 ? (
        <div className="space-y-1 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-medium">No se ha podido leer:</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {estado.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <form key={estado.intento} action={ejecutar} className="vidrio space-y-5 rounded-xl border p-5 sm:p-6">
        <Aviso error={estado.error} />
        <div className="space-y-1.5">
          <label htmlFor="paquete" className={claseEtiquetaBloque}>
            Paquete de cláusulas
          </label>
          <textarea
            id="paquete"
            name="paquete"
            defaultValue={estado.error ? (estado.pegado ?? "") : ""}
            rows={18}
            className={`${claseTextarea} min-h-72 font-mono text-[0.8125rem] leading-relaxed`}
            placeholder={"### RESP-01 · Tope de responsabilidad\n```\nTexto de la cláusula…\n```"}
          />
          <p className={claseAyuda}>
            Pega el documento entero (por ejemplo, el paquete de RuralProp): sólo se importan los bloques que llevan un
            título «### CÓDIGO · Título» y debajo su texto entre <code className="font-mono">```</code>. Las notas y
            tablas se ignoran. Si un código ya existe, se actualiza su borrador o se crea una versión nueva en
            borrador; lo validado no se toca.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-5">
          <CampoAutor />
          <BotonEnviar pendiente="Importando…">Importar como borradores</BotonEnviar>
        </div>
      </form>
    </div>
  )
}

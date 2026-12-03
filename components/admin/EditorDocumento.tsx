"use client"

import { useActionState, useRef, useState, useTransition } from "react"
import { flushSync } from "react-dom"
import { Plus } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import { claseAyuda, claseEtiquetaBloque, claseSelect, claseTextarea } from "@/components/admin/campos"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { textoError } from "@/lib/admin/mensajes"
import { ESTADO_INICIAL, type EstadoEditor } from "@/lib/documentos/estado"
import type { RespuestaIA } from "@/lib/ia/estado"
import { MAX_INDICACIONES, type TareaIA } from "@/lib/ia/minimo"
import { MAX_PARTIDAS, NOMBRE_PERIODICIDAD, PERIODICIDADES } from "@/lib/documentos/modelo"
import {
  MAX_NOTAS,
  MAX_TITULO_DOC,
  MAX_VALOR_VARIABLE,
  nombreCampoPartida,
  type CampoPartida,
} from "@/lib/documentos/montaje"

type Accion = (anterior: EstadoEditor, datos: FormData) => Promise<EstadoEditor>

/** Una tarifa del catálogo, ya escrita como se rellena una fila de importes. */
export type TarifaEditor = { id: string; nombre: string; valores: Record<CampoPartida, string> }

const CAMPOS_FILA: CampoPartida[] = ["concepto", "cantidad", "precio", "periodicidad", "valor"]

export type ClausulaEditor = {
  id: string
  codigo: string
  version: number
  titulo: string
  estado: "borrador" | "validada" | "retirada"
  /** Variables que el texto pide y tiene que escribir una persona. */
  variables: string[]
}

type Valores = Record<string, string>

type AyudaIa = {
  /** Si hay clave de la API en este entorno. */
  disponible: boolean
  accion: (datos: FormData) => Promise<RespuestaIA>
}

function Cuerpo({
  v,
  clausulas,
  tipo,
  ia,
  tarifas,
}: {
  v: Valores
  clausulas: ClausulaEditor[]
  tipo: string
  ia: AyudaIa
  tarifas: TarifaEditor[]
}) {
  const importesRef = useRef<HTMLElement>(null)
  const [respuesta, setRespuesta] = useState<RespuestaIA | null>(null)
  const [pendiente, iniciar] = useTransition()
  const [usada, setUsada] = useState(false)

  // La IA se llama desde un manejador y no desde un botón de formulario: una acción de formulario
  // vaciaría al terminar los campos que aún no se han guardado.
  function lanzar(formulario: HTMLFormElement | null, tarea: TareaIA) {
    if (!formulario) return
    const datos = new FormData(formulario)
    datos.set("tarea_ia", tarea)
    setRespuesta(null)
    iniciar(async () => {
      setRespuesta(await ia.accion(datos))
    })
  }

  function usarComoNotas(texto: string) {
    const area = document.getElementById("notas")
    if (!(area instanceof HTMLTextAreaElement)) return
    area.value = area.value.trim() ? `${area.value.trim()}\n\n${texto}` : texto
    setUsada(true)
  }

  const [elegidas, setElegidas] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(clausulas.map((c) => [c.id, v[`clausula_${c.id}`] === "on"]))
  )
  const [orden, setOrden] = useState<Record<string, string>>(() =>
    Object.fromEntries(clausulas.map((c) => [c.id, v[`orden_${c.id}`] ?? ""]))
  )
  const filasIniciales = (() => {
    let n = 1
    for (let i = 0; i < MAX_PARTIDAS; i++) {
      if (v[nombreCampoPartida(i, "concepto")] || v[nombreCampoPartida(i, "precio")]) n = i + 1
    }
    return n
  })()
  const [filas, setFilas] = useState(filasIniciales)

  // Los campos de importes no están controlados por React (se leen al guardar), así que el
  // catálogo escribe directamente en ellos: en la primera fila vacía o en una nueva.
  function campo(i: number, c: CampoPartida): HTMLInputElement | HTMLSelectElement | null {
    const el = importesRef.current?.querySelector(`[name="${nombreCampoPartida(i, c)}"]`)
    return el instanceof HTMLInputElement || el instanceof HTMLSelectElement ? el : null
  }

  function anadirTarifa(id: string) {
    const tarifa = tarifas.find((t) => t.id === id)
    if (!tarifa) return
    let fila = -1
    for (let i = 0; i < filas; i++) {
      if (!campo(i, "concepto")?.value.trim() && !campo(i, "precio")?.value.trim()) {
        fila = i
        break
      }
    }
    if (fila === -1) {
      if (filas >= MAX_PARTIDAS) return
      fila = filas
      flushSync(() => setFilas(filas + 1))
    }
    for (const c of CAMPOS_FILA) {
      const el = campo(fila, c)
      if (el) el.value = tarifa.valores[c]
    }
  }

  function alternar(id: string, marcada: boolean) {
    setElegidas((e) => ({ ...e, [id]: marcada }))
    if (marcada) {
      setOrden((o) => {
        if (o[id]) return o
        const mayor = Math.max(0, ...Object.values(o).map((x) => Number(x) || 0))
        return { ...o, [id]: String(mayor + 1) }
      })
    }
  }

  // Las variables de las cláusulas elegidas, en el orden del contrato y sin repetir.
  const seleccionadas = clausulas
    .filter((c) => elegidas[c.id])
    .sort((a, b) => (Number(orden[a.id]) || 999) - (Number(orden[b.id]) || 999) || a.codigo.localeCompare(b.codigo))
  const variables = [...new Set(seleccionadas.flatMap((c) => c.variables))]

  return (
    <>
      <section className="space-y-4" aria-labelledby="ed-datos">
        <h2 id="ed-datos" className="font-heading text-lg font-medium">
          Datos del documento
        </h2>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <div className="space-y-1.5">
            <label htmlFor="titulo" className={claseEtiquetaBloque}>
              Título
            </label>
            <Input id="titulo" name="titulo" defaultValue={v.titulo ?? ""} required maxLength={MAX_TITULO_DOC} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="iva" className={claseEtiquetaBloque}>
              IVA (%)
            </label>
            <Input id="iva" name="iva" type="number" min={0} max={30} step={1} defaultValue={v.iva ?? "21"} />
          </div>
        </div>
        <p className={claseAyuda}>
          El IVA se suma a los importes de abajo (0 = sin IVA). Cómo se factura entre Propus y cada cliente (por
          ejemplo, si es de fuera de España) lo decide el asesor: este campo sólo refleja lo que se acuerde.
        </p>
      </section>

      <section ref={importesRef} className="space-y-3" aria-labelledby="ed-partidas">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="ed-partidas" className="font-heading text-lg font-medium">
            Importes {tipo === "presupuesto" ? "(obligatorios en un presupuesto)" : "(si los lleva)"}
          </h2>
          {tarifas.length > 0 ? (
            <select
              value=""
              onChange={(e) => anadirTarifa(e.target.value)}
              aria-label="Añadir una tarifa del catálogo"
              className={`${claseSelect} w-full sm:w-80`}
            >
              <option value="">Añadir del catálogo…</option>
              {tarifas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <div className="hidden grid-cols-[minmax(0,1fr)_4rem_7rem_7.5rem_7rem] gap-3 text-xs text-muted-foreground sm:grid">
          <span>Concepto</span>
          <span>Cant.</span>
          <span>Precio (€, sin IVA)</span>
          <span>Periodicidad</span>
          <span>Valor por separado</span>
        </div>
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_4rem_7rem_7.5rem_7rem]">
            <Input
              name={nombreCampoPartida(i, "concepto")}
              defaultValue={v[nombreCampoPartida(i, "concepto")] ?? ""}
              aria-label={`Concepto de la partida ${i + 1}`}
              placeholder="Alta y puesta en marcha"
              maxLength={MAX_TITULO_DOC}
            />
            <Input
              name={nombreCampoPartida(i, "cantidad")}
              defaultValue={v[nombreCampoPartida(i, "cantidad")] ?? "1"}
              aria-label={`Cantidad de la partida ${i + 1}`}
              inputMode="numeric"
            />
            <Input
              name={nombreCampoPartida(i, "precio")}
              defaultValue={v[nombreCampoPartida(i, "precio")] ?? ""}
              aria-label={`Precio de la partida ${i + 1}`}
              inputMode="decimal"
              placeholder="950,00"
            />
            <select
              name={nombreCampoPartida(i, "periodicidad")}
              defaultValue={v[nombreCampoPartida(i, "periodicidad")] ?? "unico"}
              aria-label={`Periodicidad de la partida ${i + 1}`}
              className={claseSelect}
            >
              {PERIODICIDADES.map((p) => (
                <option key={p} value={p}>
                  {NOMBRE_PERIODICIDAD[p]}
                </option>
              ))}
            </select>
            <Input
              name={nombreCampoPartida(i, "valor")}
              defaultValue={v[nombreCampoPartida(i, "valor")] ?? ""}
              aria-label={`Valor por separado de la partida ${i + 1} (opcional)`}
              inputMode="decimal"
              placeholder="Opcional"
            />
          </div>
        ))}
        {filas < MAX_PARTIDAS ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setFilas((n) => n + 1)}>
            <Plus aria-hidden />
            Añadir partida
          </Button>
        ) : null}
        <p className={claseAyuda}>
          Una fila vacía se ignora. Los importes se escriben como 950 o 950,50. «Valor por separado» es opcional: lo
          que costaría lo incluido si se contratara suelto (el PDF enseña «valor X € → pagas Y €»). Lo del catálogo se
          puede cambiar después de añadirlo.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="ed-clausulas">
        <h2 id="ed-clausulas" className="font-heading text-lg font-medium">
          Cláusulas
        </h2>
        <p className={claseAyuda}>
          De cada código sale la versión validada o, si aún no la hay, su borrador (marcado en rojo): con borradores el
          documento se monta y se ve en PDF, pero no se puede enviar hasta que el asesor los valide. El número es el
          orden en el documento; los anexos (ANX-) van siempre al final, detrás de las firmas.
        </p>
        {clausulas.length === 0 ? (
          <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            La biblioteca está vacía. Crea cláusulas o importa un paquete en la sección Cláusulas.
          </p>
        ) : (
          <ul className="space-y-2">
            {clausulas.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2"
              >
                <input
                  id={`cl-${c.id}`}
                  type="checkbox"
                  name={`clausula_${c.id}`}
                  checked={Boolean(elegidas[c.id])}
                  onChange={(e) => alternar(c.id, e.target.checked)}
                  className="size-4 accent-primary"
                />
                <label htmlFor={`cl-${c.id}`} className="min-w-0 flex-1 text-sm">
                  <span className="mr-2 font-mono text-muted-foreground">
                    {c.codigo} v{c.version}
                  </span>
                  {c.titulo}
                  {c.estado !== "validada" ? (
                    <span className="ml-2 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
                      {c.estado === "retirada" ? "Retirada: no se podrá enviar" : "Borrador: falta validarla"}
                    </span>
                  ) : null}
                </label>
                <Input
                  name={`orden_${c.id}`}
                  value={orden[c.id] ?? ""}
                  onChange={(e) => setOrden((o) => ({ ...o, [c.id]: e.target.value }))}
                  disabled={!elegidas[c.id]}
                  aria-label={`Orden de ${c.codigo}`}
                  inputMode="numeric"
                  maxLength={3}
                  className="w-14 text-center"
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {variables.length > 0 ? (
        <section className="space-y-3" aria-labelledby="ed-variables">
          <h2 id="ed-variables" className="font-heading text-lg font-medium">
            Datos que piden las cláusulas
          </h2>
          <p className={claseAyuda}>
            Los datos del cliente, el número y la fecha se rellenan solos. Estos los escribes tú; hasta que estén todos
            el documento no se puede enviar.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {variables.map((nombre) => (
              <div key={nombre} className="space-y-1.5">
                <label htmlFor={`var_${nombre}`} className={claseEtiquetaBloque}>
                  {nombre.replace(/_/g, " ")}
                </label>
                <Input
                  id={`var_${nombre}`}
                  name={`var_${nombre}`}
                  defaultValue={v[`var_${nombre}`] ?? ""}
                  maxLength={MAX_VALOR_VARIABLE}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3" aria-labelledby="ed-ia">
        <h2 id="ed-ia" className="font-heading text-lg font-medium">
          Ayuda con IA (opcional)
        </h2>
        <p className={claseAyuda}>
          La IA <strong>no ve los datos del cliente</strong> (ni su nombre, NIF, domicilio o contacto): esos se
          insertan en el servidor al montar el PDF. Sólo ve los códigos y títulos de las cláusulas, los importes y lo
          que escribas aquí. Propone; no guarda nada y no inventa cláusulas: lo legal es de las cláusulas validadas.
        </p>
        {ia.disponible ? (
          <>
            <textarea
              id="indicaciones_ia"
              name="indicaciones_ia"
              maxLength={MAX_INDICACIONES}
              rows={3}
              aria-label="Indicaciones para la IA"
              className={claseTextarea}
              placeholder="Qué quieres que aclare: p. ej. «incluye 2 h de formación inicial y la entrega en 3 semanas»."
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pendiente}
                onClick={(e) => lanzar(e.currentTarget.form, "notas")}
              >
                {pendiente ? "Pensando…" : "Proponer notas"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pendiente}
                onClick={(e) => lanzar(e.currentTarget.form, "revision")}
              >
                Revisar incoherencias
              </Button>
              <span className={claseAyuda}>Se basa en lo que hay ahora en el editor, aunque no lo hayas guardado.</span>
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            La IA no está activada en este entorno (falta ANTHROPIC_API_KEY).
          </p>
        )}
        {respuesta?.error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {textoError(respuesta.error) ?? "La IA no ha podido contestar."}
            {respuesta.donde ? ` (en ${respuesta.donde})` : ""}
          </p>
        ) : null}
        {respuesta?.texto ? (
          <div className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-4">
            <p className="text-xs font-medium text-muted-foreground">
              {respuesta.tarea === "notas" ? "Propuesta de notas" : "Posibles incoherencias"} (de la IA, revísala)
            </p>
            <p className="text-sm leading-relaxed whitespace-pre-line">{respuesta.texto}</p>
            {respuesta.tarea === "notas" ? (
              <Button type="button" size="sm" onClick={() => usarComoNotas(respuesta.texto ?? "")}>
                Usar como notas
              </Button>
            ) : null}
          </div>
        ) : null}
        <input type="hidden" name="asistida_ia" value={usada ? "1" : ""} />
      </section>

      <section className="space-y-2" aria-labelledby="ed-notas">
        <h2 id="ed-notas" className="font-heading text-lg font-medium">
          Notas
        </h2>
        <textarea
          id="notas"
          name="notas"
          defaultValue={v.notas ?? ""}
          maxLength={MAX_NOTAS}
          aria-labelledby="ed-notas"
          className={claseTextarea}
          placeholder="Aclaraciones del alcance, plazos o condiciones particulares que salen al final del documento."
        />
        <p className={claseAyuda}>Salen en el PDF al final. Lo que sea una condición legal va en una cláusula validada.</p>
      </section>

      <div className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-5">
        <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-sm">
          <label htmlFor="nota_cambio" className={claseEtiquetaBloque}>
            Qué has cambiado (opcional)
          </label>
          <Input id="nota_cambio" name="nota_cambio" defaultValue={v.nota_cambio ?? ""} maxLength={200} />
        </div>
        <CampoAutor valor={v.hecho_por ?? ""} />
        <BotonEnviar>Guardar versión</BotonEnviar>
      </div>
    </>
  )
}

/**
 * Editor de un borrador. Cada guardado crea una versión nueva (las anteriores
 * se conservan). Si el servidor rechaza algo, devuelve todo lo escrito y aquí se
 * vuelve a pintar tal cual: un contrato a medias no se pierde.
 */
export default function EditorDocumento({
  accion,
  documentoId,
  versionBase,
  tipo,
  inicial,
  clausulas,
  ia,
  tarifas = [],
}: {
  accion: Accion
  documentoId: string
  /** La versión que se tenía abierta: si otra persona guarda antes, no se pisa. */
  versionBase: number
  tipo: string
  inicial: Valores
  clausulas: ClausulaEditor[]
  ia: AyudaIa
  /** Tarifas del catálogo del servicio del documento. */
  tarifas?: TarifaEditor[]
}) {
  const [estado, ejecutar] = useActionState(accion, ESTADO_INICIAL)
  const v = estado.valores ?? inicial

  return (
    <form key={estado.intento} action={ejecutar} className="vidrio space-y-8 rounded-xl border p-5 sm:p-6">
      <Aviso error={estado.error} />
      <input type="hidden" name="id" value={documentoId} />
      <input type="hidden" name="version_base" value={versionBase} />
      <Cuerpo v={v} clausulas={clausulas} tipo={tipo} ia={ia} tarifas={tarifas} />
    </form>
  )
}

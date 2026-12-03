import { NOMBRE_PERIODICIDAD, formatearEuros, importeDePartida } from "@/lib/documentos/modelo"
import { fechaEnLetras, type DocumentoMontado } from "@/lib/documentos/montaje"

/** Párrafo con las variables sin rellenar resaltadas, para que se vean de un vistazo. */
function Texto({ texto }: { texto: string }) {
  const trozos = texto.split(/(\{\{[^}]*\}\})/g)
  return (
    <>
      {trozos.map((t, i) =>
        t.startsWith("{{") ? (
          <mark key={i} className="rounded bg-destructive/15 px-1 font-mono text-[0.8em] text-destructive">
            {t}
          </mark>
        ) : (
          <span key={i}>{t}</span>
        )
      )}
    </>
  )
}

/**
 * Vista previa del documento montado (la versión guardada): el mismo contenido
 * que irá al PDF, con las variables sin rellenar marcadas en rojo.
 */
export default function VistaPreviaDocumento({ montado }: { montado: DocumentoMontado }) {
  const t = montado.totales
  const hayUnico = montado.partidas.some((p) => p.periodicidad === "unico")
  const hayMensual = montado.partidas.some((p) => p.periodicidad === "mensual")

  return (
    <article className="vidrio space-y-6 rounded-xl border p-5 text-sm sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <p className="font-semibold">{montado.propus.nombre || "Datos de Propus sin configurar"}</p>
          <p className="text-xs text-muted-foreground">
            {[montado.propus.identificacion, montado.propus.domicilio, montado.propus.correo].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono font-semibold">{montado.numero}</p>
          <p className="text-xs text-muted-foreground">{fechaEnLetras(montado.fecha)}</p>
        </div>
      </header>

      <h3 className="font-heading text-xl font-semibold">{montado.titulo}</h3>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-muted/40 p-3">
          <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground">PRESTADOR</p>
          <p className="font-medium">{montado.propus.nombre}</p>
          <p>{montado.propus.identificacion}</p>
          <p>{montado.propus.domicilio}</p>
        </div>
        <div className="rounded-lg bg-muted/40 p-3">
          <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground">CLIENTE</p>
          <p className="font-medium">{montado.cliente.nombreFiscal}</p>
          <p>NIF {montado.cliente.nif}</p>
          {montado.cliente.representante ? (
            <p>
              Representado por {montado.cliente.representante}
              {montado.cliente.cargoRepresentante ? ` (${montado.cliente.cargoRepresentante})` : ""}
            </p>
          ) : null}
        </div>
      </div>

      {montado.partidas.length > 0 ? (
        <section className="space-y-2">
          <h4 className="font-heading font-medium">Importes</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-left">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">Concepto</th>
                  <th className="py-1 text-right font-medium">Cant.</th>
                  <th className="py-1 text-right font-medium">Precio</th>
                  <th className="py-1 text-right font-medium">Importe</th>
                  <th className="py-1 pl-3 font-medium">Periodo</th>
                </tr>
              </thead>
              <tbody>
                {montado.partidas.map((p, i) => (
                  <tr key={i} className="border-t border-border/50">
                    <td className="py-1.5">{p.concepto}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.cantidad}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatearEuros(p.precioCent)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatearEuros(importeDePartida(p))}</td>
                    <td className="py-1.5 pl-3">{NOMBRE_PERIODICIDAD[p.periodicidad]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ml-auto max-w-xs space-y-0.5 text-right tabular-nums">
            {hayUnico ? (
              <>
                <div className="flex justify-between gap-6 text-muted-foreground">
                  <dt>Pago único, sin IVA</dt>
                  <dd>{formatearEuros(t.unicoBase)}</dd>
                </div>
                {montado.ivaPct > 0 ? (
                  <div className="flex justify-between gap-6 text-muted-foreground">
                    <dt>IVA {montado.ivaPct} %</dt>
                    <dd>{formatearEuros(t.unicoIva)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-6 font-semibold">
                  <dt>Total pago único</dt>
                  <dd>{formatearEuros(t.unicoTotal)}</dd>
                </div>
              </>
            ) : null}
            {hayMensual ? (
              <>
                <div className="flex justify-between gap-6 pt-2 text-muted-foreground">
                  <dt>Cuota mensual, sin IVA</dt>
                  <dd>{formatearEuros(t.mensualBase)}</dd>
                </div>
                {montado.ivaPct > 0 ? (
                  <div className="flex justify-between gap-6 text-muted-foreground">
                    <dt>IVA {montado.ivaPct} %</dt>
                    <dd>{formatearEuros(t.mensualIva)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-6 font-semibold">
                  <dt>Total al mes</dt>
                  <dd>{formatearEuros(t.mensualTotal)}</dd>
                </div>
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

      {montado.clausulas.map((c) => (
        <section key={c.codigo} className="space-y-2">
          <h4 className="font-heading font-medium">
            {c.numero}. {c.titulo}{" "}
            <span className="font-mono text-xs font-normal text-muted-foreground">
              {c.codigo} v{c.version}
            </span>
          </h4>
          {c.parrafos.map((p, i) => (
            <p key={i} className="whitespace-pre-line leading-relaxed">
              <Texto texto={p} />
            </p>
          ))}
        </section>
      ))}

      {montado.notas.length > 0 ? (
        <section className="space-y-2">
          <h4 className="font-heading font-medium">Notas</h4>
          {montado.notas.map((n, i) => (
            <p key={i} className="whitespace-pre-line leading-relaxed">
              {n}
            </p>
          ))}
        </section>
      ) : null}
    </article>
  )
}

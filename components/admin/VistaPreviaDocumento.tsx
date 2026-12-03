import {
  NOMBRE_PERIODICIDAD,
  ROTULOS_PERIODICIDAD,
  SUFIJO_PERIODICIDAD,
  bloquesDeTotales,
  formatearEuros,
  importeDePartida,
} from "@/lib/documentos/modelo"
import {
  domicilioEnUnaLinea,
  fechaEnLetras,
  representacionCliente,
  type BloqueClausula,
  type DocumentoMontado,
} from "@/lib/documentos/montaje"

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

function Clausula({ c, numerada }: { c: BloqueClausula; numerada: boolean }) {
  return (
    <section className="space-y-2">
      <h4 className="font-heading font-medium">
        {numerada ? `${c.numero}. ` : ""}
        {c.titulo}{" "}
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
  )
}

/**
 * Vista previa del documento montado (la versión guardada): el mismo contenido
 * que irá al PDF, con las variables sin rellenar marcadas en rojo.
 */
export default function VistaPreviaDocumento({ montado }: { montado: DocumentoMontado }) {
  const bloques = bloquesDeTotales(montado.partidas, montado.ivaPct)
  const representacion = representacionCliente(montado.cliente)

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
          <p>{domicilioEnUnaLinea(montado.cliente)}</p>
          {representacion ? <p>{representacion}</p> : null}
        </div>
      </div>

      {montado.resumen.length > 0 ? (
        <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-lg border border-border/60 bg-muted/30 px-4 py-3">
          {montado.resumen.map((r) => (
            <div key={r.periodicidad}>
              <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">
                {ROTULOS_PERIODICIDAD[r.periodicidad].resumen}
              </p>
              <p className="text-base font-semibold tabular-nums">
                {formatearEuros(r.baseCent)}
                <span className="text-xs font-normal text-muted-foreground">
                  {SUFIJO_PERIODICIDAD[r.periodicidad]}
                  {montado.ivaPct > 0 ? " + IVA" : ""}
                </span>
              </p>
              {r.valorCent ? (
                <p className="text-xs text-muted-foreground">
                  Valor por separado: <span className="line-through">{formatearEuros(r.valorCent)}</span>
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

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
                    <td className="py-1.5">
                      {p.concepto}
                      {p.valorCent ? (
                        <span className="block text-xs text-muted-foreground">
                          Valor por separado: {formatearEuros(p.valorCent)}
                        </span>
                      ) : null}
                    </td>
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
            {bloques.map((b, i) => (
              <div key={b.periodicidad} className={i > 0 ? "pt-2" : undefined}>
                <div className="flex justify-between gap-6 text-muted-foreground">
                  <dt>{ROTULOS_PERIODICIDAD[b.periodicidad].base}</dt>
                  <dd>{formatearEuros(b.base)}</dd>
                </div>
                {montado.ivaPct > 0 ? (
                  <div className="flex justify-between gap-6 text-muted-foreground">
                    <dt>IVA {montado.ivaPct} %</dt>
                    <dd>{formatearEuros(b.iva)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-6 font-semibold">
                  <dt>{ROTULOS_PERIODICIDAD[b.periodicidad].total}</dt>
                  <dd>{formatearEuros(b.total)}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {montado.clausulas.map((c) => (
        <Clausula key={c.codigo} c={c} numerada />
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

      {montado.anexos.length > 0 ? (
        <div className="space-y-6 border-t border-border/60 pt-6">
          <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground">
            ANEXOS (en el PDF van detrás de las firmas)
          </p>
          {montado.anexos.map((c) => (
            <Clausula key={c.codigo} c={c} numerada={false} />
          ))}
        </div>
      ) : null}
    </article>
  )
}

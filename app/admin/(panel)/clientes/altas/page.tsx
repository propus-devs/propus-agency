import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import { claseAyuda } from "@/components/admin/campos"
import FormularioEnlaceAlta from "@/components/admin/FormularioEnlaceAlta"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { buttonVariants } from "@/components/ui/button"
import { exigirAdmin } from "@/lib/admin/sesion"
import { DIAS_ENLACE, DIAS_REVISION, seBorraEl } from "@/lib/clientes/altas"
import { listarAltas, purgarAltas } from "@/lib/clientes/altas-repo"
import { hayBaseDeDatos } from "@/lib/db"
import { privacidadEstado } from "@/lib/privacidad-estado"
import { formatearFechaCorta, formatearHora } from "@/lib/reservas/huecos"
import { cn } from "@/lib/utils"
import { borrarAltaAccion, crearEnlaceAccion } from "./actions"

function cuando(d: Date): string {
  return `${formatearFechaCorta(d)}, ${formatearHora(d)}`
}

export default async function PaginaAltas({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await exigirAdmin()
  const { ok, error } = await searchParams

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="clientes" titulo="Altas por enlace">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  // Lo que ya cumplió su plazo se borra antes de enseñar la lista (no hay nada que revisar ahí).
  await purgarAltas()
  const altas = await listarAltas()
  const recibidas = altas.flatMap((a) => (a.enviadoEn ? [{ ...a, enviadoEn: a.enviadoEn }] : []))
  const sinUsar = altas.filter((a) => !a.enviadoEn)

  return (
    <Pagina
      actual="clientes"
      titulo="Altas por enlace"
      descripcion="El cliente rellena sus datos desde un enlace personal y vosotros los revisáis antes de crear su ficha."
    >
      <Link href="/admin/clientes" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}>
        <ArrowLeft aria-hidden />
        Volver a los clientes
      </Link>

      <Aviso ok={ok} error={error} />

      <section aria-labelledby="titulo-crear" className="vidrio space-y-4 rounded-xl border p-5 sm:p-6">
        <h2 id="titulo-crear" className="font-heading text-lg font-medium">
          Crear un enlace
        </h2>
        {!privacidadEstado.copiasSeguridad ? (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            La base todavía no tiene copias de seguridad automáticas: no mandéis enlaces a clientes reales hasta la
            migración (decisión del 24 de noviembre). Para probar, sin problema.
          </p>
        ) : null}
        <FormularioEnlaceAlta accion={crearEnlaceAccion} />
        <p className={claseAyuda}>
          Mándaselo por WhatsApp o por correo. Sirve una sola vez y caduca a los {DIAS_ENLACE} días. El cliente ve un
          formulario con los mismos datos que la ficha (sin las notas internas) y un texto de protección de datos.
        </p>
      </section>

      <section aria-labelledby="titulo-recibidas" className="space-y-3">
        <h2 id="titulo-recibidas" className="font-heading text-lg font-medium">
          Recibidas, por revisar ({recibidas.length})
        </h2>
        {recibidas.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">No hay ninguna alta por revisar.</p>
        ) : (
          <ul className="space-y-3">
            {recibidas.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/admin/clientes/altas/${a.id}`}
                  className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.valores?.nombre_fiscal || "(sin nombre)"}</p>
                    <p className="text-sm text-muted-foreground">
                      {a.nota ? `${a.nota} · ` : ""}recibida el {cuando(a.enviadoEn)} · se borra sola el{" "}
                      {formatearFechaCorta(seBorraEl(a.enviadoEn))} si nadie la revisa
                    </p>
                  </div>
                  <span className="font-mono text-sm text-muted-foreground">{a.valores?.nif ?? ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-sin-usar" className="space-y-3">
        <h2 id="titulo-sin-usar" className="font-heading text-lg font-medium">
          Enlaces enviados, sin respuesta ({sinUsar.length})
        </h2>
        {sinUsar.length === 0 ? (
          <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">No hay enlaces pendientes.</p>
        ) : (
          <ul className="space-y-3">
            {sinUsar.map((a) => (
              <li
                key={a.id}
                className="vidrio flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.nota || "(sin nota)"}</p>
                  <p className="text-sm text-muted-foreground">
                    Creado por {a.creadoPor} el {cuando(a.creadoEn)} · caduca el {cuando(a.caducaEn)}
                  </p>
                </div>
                <form action={borrarAltaAccion}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="tipo" value="anular" />
                  <BotonEnviar variant="outline" size="sm" pendiente="Anulando…">
                    Anular
                  </BotonEnviar>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className={claseAyuda}>
        Plazos: un enlace sin usar se borra al caducar; un alta que nadie revisa, a los {DIAS_REVISION} días de
        recibirla; al crear el cliente o descartarla, el alta se borra en el momento (los datos quedan sólo en la ficha).
        Del enlace sólo se guarda una huella: no se puede volver a ver.
      </p>
    </Pagina>
  )
}

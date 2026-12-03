import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import BotonEnviar from "@/components/admin/BotonEnviar"
import { claseAyuda } from "@/components/admin/campos"
import FormularioCliente from "@/components/admin/FormularioCliente"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { buttonVariants } from "@/components/ui/button"
import { exigirAdmin } from "@/lib/admin/sesion"
import { seBorraEl } from "@/lib/clientes/altas"
import { obtenerAlta } from "@/lib/clientes/altas-repo"
import { hayBaseDeDatos } from "@/lib/db"
import { formatearFechaCorta, formatearHora } from "@/lib/reservas/huecos"
import { esUuid } from "@/lib/reservas/validacion"
import { cn } from "@/lib/utils"
import { aceptarAltaAccion, borrarAltaAccion } from "../actions"

export default async function PaginaRevisarAlta({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const { id } = await params
  if (!esUuid(id)) notFound()

  if (!hayBaseDeDatos()) {
    return (
      <Pagina actual="clientes" titulo="Revisar alta">
        <SinBaseDeDatos />
      </Pagina>
    )
  }

  const alta = await obtenerAlta(id)
  if (!alta || !alta.enviadoEn || !alta.valores) notFound()

  return (
    <Pagina
      actual="clientes"
      titulo={`Revisar alta: ${alta.valores.nombre_fiscal || "(sin nombre)"}`}
      descripcion={`Recibida el ${formatearFechaCorta(alta.enviadoEn)}, ${formatearHora(alta.enviadoEn)}${alta.nota ? ` · ${alta.nota}` : ""}.`}
    >
      <Link
        href="/admin/clientes/altas"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}
      >
        <ArrowLeft aria-hidden />
        Volver a las altas
      </Link>

      <p className={claseAyuda}>
        Es lo que ha escrito el cliente: revísalo y corrige lo que haga falta. Al crear el cliente, esta alta se borra y
        los datos quedan sólo en su ficha. Si nadie la revisa, se borra sola el {formatearFechaCorta(seBorraEl(alta.enviadoEn))}.
      </p>

      <FormularioCliente
        accion={aceptarAltaAccion}
        inicial={alta.valores}
        altaId={alta.id}
        textoBoton="Crear cliente"
      />

      <form action={borrarAltaAccion} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="id" value={alta.id} />
        <input type="hidden" name="tipo" value="descartar" />
        <BotonEnviar variant="outline" pendiente="Descartando…">
          Descartar y borrar
        </BotonEnviar>
        <span className={claseAyuda}>
          Si no es un cliente (o ya lo teníais), descártala: se borran sus datos en el momento.
        </span>
      </form>
    </Pagina>
  )
}

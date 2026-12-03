import Link from "next/link"
import FormularioCliente from "@/components/admin/FormularioCliente"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { exigirAdmin } from "@/lib/admin/sesion"
import { hayBaseDeDatos } from "@/lib/db"
import { crearClienteAccion } from "../actions"

export default async function PaginaNuevoCliente() {
  await exigirAdmin()

  return (
    <Pagina
      actual="clientes"
      titulo="Nuevo cliente"
      descripcion="Los datos que irán en los presupuestos y contratos. Se pueden corregir después."
    >
      <Link
        href="/admin/clientes"
        className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        ← Volver a los clientes
      </Link>
      {hayBaseDeDatos() ? (
        <FormularioCliente accion={crearClienteAccion} textoBoton="Crear cliente" />
      ) : (
        <SinBaseDeDatos />
      )}
    </Pagina>
  )
}

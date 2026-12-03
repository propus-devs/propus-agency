import Link from "next/link"
import FormularioClausula from "@/components/admin/FormularioClausula"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { exigirAdmin } from "@/lib/admin/sesion"
import { hayBaseDeDatos } from "@/lib/db"
import { crearClausulaAccion } from "../actions"

export default async function PaginaNuevaClausula() {
  await exigirAdmin()

  return (
    <Pagina
      actual="clausulas"
      titulo="Nueva cláusula"
      descripcion="Se crea como borrador. Ya se puede poner en un documento, pero el documento no se podrá enviar hasta que el asesor la valide."
    >
      <Link
        href="/admin/clausulas"
        className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        ← Volver a las cláusulas
      </Link>
      {hayBaseDeDatos() ? (
        <FormularioClausula accion={crearClausulaAccion} textoBoton="Crear cláusula" />
      ) : (
        <SinBaseDeDatos />
      )}
    </Pagina>
  )
}

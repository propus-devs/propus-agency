import Link from "next/link"
import FormularioImportar from "@/components/admin/FormularioImportar"
import Pagina from "@/components/admin/Pagina"
import SinBaseDeDatos from "@/components/admin/SinBaseDeDatos"
import { exigirAdmin } from "@/lib/admin/sesion"
import { hayBaseDeDatos } from "@/lib/db"
import { importarClausulasAccion } from "../actions"

export default async function PaginaImportarClausulas() {
  await exigirAdmin()

  return (
    <Pagina
      actual="clausulas"
      titulo="Importar cláusulas"
      descripcion="Mete de golpe un paquete de textos en la biblioteca, como borradores, para montar documentos mientras los asesores los revisan."
    >
      <Link
        href="/admin/clausulas"
        className="block w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        ← Volver a las cláusulas
      </Link>
      {hayBaseDeDatos() ? <FormularioImportar accion={importarClausulasAccion} /> : <SinBaseDeDatos />}
    </Pagina>
  )
}

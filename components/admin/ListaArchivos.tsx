import { FileText } from "lucide-react"
import CampoAutor from "@/components/admin/CampoAutor"
import BotonEnviar from "@/components/admin/BotonEnviar"
import { claseAyuda, claseEtiquetaBloque, claseSelect } from "@/components/admin/campos"
import type { Archivo } from "@/lib/archivos/repo"
import { MAX_BYTES, NOMBRE_TIPO_ARCHIVO, TIPOS_SUBIDA } from "@/lib/archivos/validacion"
import { formatearFechaCorta } from "@/lib/reservas/huecos"

function pesoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
}

/** Los archivos guardados (sin su contenido), con enlace para abrirlos. */
export function ListaArchivos({ archivos }: { archivos: Archivo[] }) {
  if (archivos.length === 0) {
    return <p className="vidrio rounded-xl border p-5 text-sm text-muted-foreground">Todavía no hay archivos.</p>
  }
  return (
    <ul className="space-y-2">
      {archivos.map((a) => (
        <li key={a.id}>
          <a
            href={`/admin/archivos/${a.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="vidrio flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-muted/40"
          >
            <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-medium">{a.nombre}</span>
            <span className="text-xs text-muted-foreground">
              {NOMBRE_TIPO_ARCHIVO[a.tipo]} · {pesoLegible(a.bytes)} · {formatearFechaCorta(a.creadoEn)} · {a.subidoPor}
            </span>
            <span className="font-mono text-[0.7rem] text-muted-foreground" title="Huella SHA-256 del fichero">
              {a.huella.slice(0, 12)}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Formulario para archivar un fichero (contrato firmado, factura…). Va a una
 * ruta y no a una acción porque una acción tiene un tope de 1 MB de cuerpo.
 */
export function SubirArchivo({
  clienteId,
  documentoId,
  id = "subir",
}: {
  clienteId: string
  /** Si se indica, el archivo queda unido a ese documento. */
  documentoId?: string
  id?: string
}) {
  return (
    <form
      action="/admin/archivos"
      method="post"
      encType="multipart/form-data"
      className="vidrio flex flex-wrap items-end gap-4 rounded-xl border p-4"
    >
      <input type="hidden" name="cliente_id" value={clienteId} />
      {documentoId ? <input type="hidden" name="documento_id" value={documentoId} /> : null}
      <div className="space-y-1.5">
        <label htmlFor={`${id}-tipo`} className={claseEtiquetaBloque}>
          Qué es
        </label>
        <select id={`${id}-tipo`} name="tipo" required defaultValue={documentoId ? "pdf_firmado" : "factura"} className={`${claseSelect} w-44`}>
          {TIPOS_SUBIDA.map((t) => (
            <option key={t} value={t}>
              {NOMBRE_TIPO_ARCHIVO[t]}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor={`${id}-archivo`} className={claseEtiquetaBloque}>
          Archivo
        </label>
        <input
          id={`${id}-archivo`}
          name="archivo"
          type="file"
          required
          accept="application/pdf,image/png,image/jpeg"
          className="block w-full max-w-xs text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-transparent file:px-3 file:py-1.5 file:text-sm"
        />
        <p className={claseAyuda}>PDF, PNG o JPEG, hasta {MAX_BYTES / (1024 * 1024)} MB.</p>
      </div>
      <CampoAutor id={`${id}-autor`} />
      <BotonEnviar pendiente="Subiendo…">Archivar</BotonEnviar>
    </form>
  )
}

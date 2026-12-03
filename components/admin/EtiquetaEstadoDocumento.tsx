import { NOMBRE_ESTADO_DOCUMENTO, type EstadoDocumento } from "@/lib/documentos/modelo"
import { cn } from "@/lib/utils"

const COLOR: Record<EstadoDocumento, string> = {
  borrador: "border-border bg-muted/50 text-muted-foreground",
  enviado: "border-primary/40 bg-primary/10 text-primary",
  aceptado: "border-brand-emerald/40 bg-brand-emerald/10 text-brand-emerald",
  firmado: "border-brand-emerald/40 bg-brand-emerald/10 text-brand-emerald",
  rechazado: "border-destructive/40 bg-destructive/10 text-destructive",
  caducado: "border-border bg-muted/50 text-muted-foreground",
  anulado: "border-destructive/40 bg-destructive/10 text-destructive",
}

/** Estado de un documento: borrador, enviado, aceptado, firmado… */
export default function EtiquetaEstadoDocumento({ estado }: { estado: EstadoDocumento }) {
  return (
    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", COLOR[estado])}>
      {NOMBRE_ESTADO_DOCUMENTO[estado]}
    </span>
  )
}

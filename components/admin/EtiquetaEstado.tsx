import { NOMBRE_ESTADO_CLAUSULA, type EstadoClausula } from "@/lib/clausulas/validacion"
import { cn } from "@/lib/utils"

const COLOR_ESTADO: Record<EstadoClausula, string> = {
  borrador: "border-border bg-muted/50 text-muted-foreground",
  validada: "border-brand-emerald/40 bg-brand-emerald/10 text-brand-emerald",
  retirada: "border-destructive/40 bg-destructive/10 text-destructive",
}

/** Estado de una cláusula: borrador, validada o retirada. */
export default function EtiquetaEstado({ estado }: { estado: EstadoClausula }) {
  return (
    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", COLOR_ESTADO[estado])}>
      {NOMBRE_ESTADO_CLAUSULA[estado]}
    </span>
  )
}

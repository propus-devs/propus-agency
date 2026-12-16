import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { ruta, type Lang, type PaginaClave } from "@/lib/i18n/idiomas"

/** Nombre del proyecto en su escena, con enlace a su página. */
export function TituloProyecto({ clave, lang, children }: { clave: PaginaClave; lang: Lang; children: string }) {
  return (
    <p className="text-sm font-semibold text-foreground">
      <Link
        href={ruta(clave, lang)}
        className="group inline-flex items-center gap-1 rounded-sm"
      >
        {children}
        <ArrowUpRight aria-hidden className="size-3.5 text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" />
      </Link>
    </p>
  )
}

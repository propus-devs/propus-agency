"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useInView } from "@/lib/use-in-view"

/**
 * Envoltorio de las escenas animadas con CSS: marca `data-live` según estén o
 * no en pantalla y globals.css pausa sus animaciones cuando no lo están.
 * Por defecto es decorativo y se oculta a los lectores de pantalla.
 */
export function Live({
  className,
  children,
  decorativo = true,
}: {
  className?: string
  children: ReactNode
  /** false si dentro hay enlaces: entonces cada escena oculta solo sus dibujos. */
  decorativo?: boolean
}) {
  const [ref, inView] = useInView<HTMLDivElement>()

  return (
    <div ref={ref} aria-hidden={decorativo || undefined} data-live={inView} className={cn("mv-live", className)}>
      {children}
    </div>
  )
}

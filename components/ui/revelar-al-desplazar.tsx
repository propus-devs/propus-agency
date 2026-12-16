"use client"

import { useEffect, useRef } from "react"

/** Píxeles de scroll a partir de los cuales se muestra la escena completa. */
const UMBRAL = 24

/**
 * Marca su `.escena` con data-revelado en cuanto se desplaza un poco (y la
 * desmarca al volver arriba). El movimiento es de globals.css y va por tiempo,
 * así que nunca se queda a medias.
 */
export function RevelarAlDesplazar() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const escena = ref.current?.closest(".escena")
    if (!escena) return
    const revisar = () => escena.toggleAttribute("data-revelado", window.scrollY > UMBRAL)
    revisar()
    window.addEventListener("scroll", revisar, { passive: true })
    return () => window.removeEventListener("scroll", revisar)
  }, [])

  return <span ref={ref} hidden />
}

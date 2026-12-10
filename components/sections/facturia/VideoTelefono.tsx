"use client"

import { useEffect, useRef, useState } from "react"
import { PauseIcon, PlayIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface Etiquetas {
  reproducir: string
  pausar: string
}

const BOTON =
  "absolute right-3 bottom-20 flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-facturia"

/**
 * Vídeo vertical (514×1142) dentro de un marco de teléfono. Siempre sin sonido.
 * Arranca solo y en bucle, salvo que el sistema pida reducir el movimiento.
 */
export default function VideoTelefono({
  src,
  poster,
  descripcion,
  etiquetas,
  className,
}: {
  src: string
  poster: string
  descripcion: string
  etiquetas: Etiquetas
  className?: string
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [enMarcha, setEnMarcha] = useState(false)

  useEffect(() => {
    const v = video.current
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Sin `muted` el navegador bloquea el arranque automático.
    v.muted = true
    v.play().catch(() => {
      // Bloqueado (ahorro de batería, datos…): queda la portada y el botón.
    })
  }, [])

  function alternarReproduccion() {
    const v = video.current
    if (!v) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }

  return (
    <div
      className={cn(
        "rounded-[2.25rem] border border-white/15 bg-facturia-card p-2 shadow-2xl shadow-facturia/10",
        className
      )}
    >
      <div className="relative aspect-514/1142 overflow-hidden rounded-[1.75rem] bg-facturia-bg">
        <video
          ref={video}
          src={src}
          poster={poster}
          aria-label={descripcion}
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setEnMarcha(true)}
          onPause={() => setEnMarcha(false)}
          className="size-full object-cover"
        />
        {/* Por encima de la barra de botones que se ve dentro del vídeo */}
        <button
          type="button"
          onClick={alternarReproduccion}
          aria-label={enMarcha ? etiquetas.pausar : etiquetas.reproducir}
          className={BOTON}
        >
          {enMarcha ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
        </button>
      </div>
    </div>
  )
}

import Image from "next/image"
import { cn } from "@/lib/utils"

/** Captura de móvil (1170×2532) dentro de un marco de teléfono. */
export default function MarcoTelefono({
  src,
  alt,
  sizes,
  className,
}: {
  src: string
  alt: string
  sizes: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-[2.25rem] border border-white/15 bg-facturia-card p-2 shadow-2xl shadow-black/60",
        className
      )}
    >
      <div className="relative aspect-1170/2532 overflow-hidden rounded-[1.75rem] bg-facturia-bg">
        <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
      </div>
    </div>
  )
}

"use client"

import type { CSSProperties, PointerEvent } from "react"
import { Live } from "@/components/sections/movement/Live"

/** En escritorio la tarjeta es una elipse y cada burbuja se centra en su punto
    (x, y) del contorno. El centrado va con `translate` (ver APARTARSE). */
const SOBRE_ELIPSE =
  "lg:left-(--x) lg:top-(--y) lg:right-auto lg:bottom-auto"

/** La burbuja se aparta del cursor: se desplaza --dx/--dy con la propiedad
    `translate` (en la elipse, además del -50% que la centra). */
const APARTARSE =
  "translate-x-(--dx,0px) translate-y-(--dy,0px) lg:translate-x-[calc(-50%+var(--dx,0px))] lg:translate-y-[calc(-50%+var(--dy,0px))] transition-[translate] duration-500 ease-out"

const EMPUJE = 36

/** Vuelve a su sitio un momento después, no al salir el cursor: así no tiembla. */
const regresos = new WeakMap<HTMLElement, number>()

function apartar({ currentTarget: el, clientX, clientY, pointerType }: PointerEvent<HTMLElement>) {
  if (pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const r = el.getBoundingClientRect()
  const dx = r.x + r.width / 2 - clientX
  const dy = r.y + r.height / 2 - clientY
  const largo = Math.hypot(dx, dy) || 1
  el.style.setProperty("--dx", `${(dx / largo) * EMPUJE}px`)
  el.style.setProperty("--dy", `${(dy / largo) * EMPUJE}px`)
  window.clearTimeout(regresos.get(el))
  regresos.set(
    el,
    window.setTimeout(() => {
      el.style.removeProperty("--dx")
      el.style.removeProperty("--dy")
    }, 700)
  )
}

/**
 * Burbujas alrededor de la tarjeta: clases de tamaño y posición respecto a ella,
 * y `tono` según el lado del degradado en el que caen. En móvil casi no hay
 * margen a los lados, así que van arriba y abajo y algunas se ocultan.
 */
const BURBUJAS = [
  { clase: "size-16 -top-10 left-2 sm:size-24 sm:-top-12 sm:-left-12", tono: "menta", x: "8%", y: "21%" },
  { clase: "size-7 -top-12 left-24 sm:size-9 sm:-top-14 sm:left-[16%]", tono: "menta", x: "25%", y: "-1%" },
  { clase: "hidden sm:block size-12 top-[46%] -left-14", tono: "hoja", x: "-3%", y: "54%" },
  { clase: "size-10 -bottom-7 left-6 sm:size-16 sm:-bottom-10 sm:left-[7%]", tono: "hoja", x: "12%", y: "84%" },
  { clase: "hidden sm:block size-5 -bottom-12 left-[24%]", tono: "hoja", x: "30%", y: "103%" },
  { clase: "size-9 -top-7 right-10 sm:size-14 sm:-top-9 sm:right-[14%]", tono: "cielo", x: "80%", y: "7%" },
  { clase: "hidden sm:block size-7 top-[18%] -right-11", tono: "cielo", x: "101%", y: "27%" },
  { clase: "hidden sm:block size-10 top-[55%] -right-12", tono: "cielo", x: "103%", y: "58%" },
  { clase: "size-20 -bottom-11 right-0 sm:size-28 sm:-bottom-14 sm:-right-12", tono: "cielo", x: "90%", y: "81%" },
  { clase: "size-6 -bottom-10 right-28 sm:size-8 sm:-bottom-12 sm:right-[20%]", tono: "cielo", x: "73%", y: "102%" },
]

/**
 * Tarjeta de cristal oscuro, en elipse (rectángulo redondeado en pantallas
 * estrechas, donde el texto no cabría), rodeada de burbujas con su degradado. Todo es CSS estático; solo se mueven con transform las
 * manchas de color y las burbujas, y se pausan fuera de pantalla (Live). Sin
 * backdrop-filter. Estilos en globals.css, bloque «Cierre».
 */
export default function FondoBurbujas() {
  return (
    <Live className="absolute inset-0">
      <div className="cta-tarjeta lg:rounded-[50%]!">
        <span className="cta-mancha cta-menta" />
        <span className="cta-mancha cta-cielo" />
        <span className="cta-mancha cta-hoja" />
        <span className="cta-brillo" />
        <span className="malla-grano" />
      </div>
      {BURBUJAS.map(({ clase, tono, x, y }, i) => (
        <span
          key={i}
          className={`cta-burbuja cta-burbuja-${tono} ${clase} ${SOBRE_ELIPSE} ${APARTARSE}`}
          style={{ "--i": i, "--x": x, "--y": y } as CSSProperties}
          onPointerEnter={apartar}
          onPointerMove={apartar}
        />
      ))}
    </Live>
  )
}

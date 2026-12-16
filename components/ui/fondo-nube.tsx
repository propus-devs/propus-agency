import type { CSSProperties } from "react"
import { Live } from "@/components/sections/movement/Live"

type Punto = readonly [number, number]

/** Cuánto sobresale cada bulto, respecto a lo que mide su base. */
const BULTO = 0.47
/** Cuánto se recoge el bulto hacia dentro de su base. Sin esto, dos bultos
    seguidos se cruzan en la junta y dejan un rabito. */
const RECOGIDO = 0.05

/**
 * Contorno de nube: los puntos (en sentido horario) se unen con bultos hacia
 * fuera y el dibujo se ajusta a una caja de 1 × 1, así vale para el recorte,
 * el borde y la sombra, y se estira con la tarjeta.
 */
function contorno(puntos: readonly Punto[]) {
  const tramos = puntos.map(([ax, ay], i) => {
    const [bx, by] = puntos[(i + 1) % puntos.length]
    const dx = bx - ax
    const dy = by - ay
    // (dy, -dx) apunta hacia fuera al recorrer en horario con la Y hacia abajo.
    const fueraX = dy * BULTO
    const fueraY = -dx * BULTO
    return [
      [ax, ay],
      [ax + fueraX + dx * RECOGIDO, ay + fueraY + dy * RECOGIDO],
      [bx + fueraX - dx * RECOGIDO, by + fueraY - dy * RECOGIDO],
      [bx, by],
    ] as const
  })

  // Límites reales de las curvas (no de sus puntos de control).
  const muestras = tramos.flatMap(([a, b, c, d]) =>
    Array.from({ length: 21 }, (_, i) => {
      const t = i / 20
      const u = 1 - t
      const punto = (eje: 0 | 1) =>
        u * u * u * a[eje] + 3 * u * u * t * b[eje] + 3 * u * t * t * c[eje] + t * t * t * d[eje]
      return [punto(0), punto(1)] as const
    })
  )
  const xs = muestras.map((p) => p[0])
  const ys = muestras.map((p) => p[1])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  const ancho = Math.max(...xs) - x0
  const alto = Math.max(...ys) - y0

  const n = ([x, y]: Punto) => `${((x - x0) / ancho).toFixed(4)} ${((y - y0) / alto).toFixed(4)}`
  return `M${n(tramos[0][0])}${tramos.map(([, b, c, d]) => `C${n(b)} ${n(c)} ${n(d)}`).join("")}Z`
}

/** El mismo contorno como máscara CSS. Recorta también en Safari lo que se
    mueve dentro, cosa que con `clip-path: url(#…)` no siempre pasa. */
function mascara(d: string) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'><path d='${d}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// Una nube apaisada para pantallas anchas y otra vertical para el móvil: una
// sola estirada a las dos proporciones quedaría deformada.
const NUBES = [
  {
    id: "nube-ancha",
    clase: "hidden sm:block",
    d: contorno([
      [70, 150], [165, 85], [315, 62], [505, 55], [690, 64], [845, 82], [930, 152],
      [945, 250], [895, 335], [765, 368], [590, 378], [410, 374], [240, 366], [100, 332],
      [55, 245],
    ]),
  },
  {
    id: "nube-alta",
    clase: "sm:hidden",
    d: contorno([
      [38, 95], [105, 52], [205, 42], [300, 66], [332, 140],
      [338, 255], [334, 375], [318, 495], [255, 548], [165, 560], [78, 540], [36, 475],
      [24, 360], [26, 230],
    ]),
  },
]

/**
 * Tarjeta de cristal oscuro con forma de nube: los degradados suaves y el grano
 * del fondo de la web en colores profundos, para que el texto claro resalte.
 * Todo es CSS y SVG estáticos; solo se mueven dos manchas de color, con
 * transform, y se pausan fuera de pantalla (Live). Sin backdrop-filter: detrás
 * ya hay un fondo difuminado y costaría repintarlo en cada fotograma.
 * Estilos en globals.css, bloque «Cierre».
 */
export default function FondoNube() {
  return NUBES.map(({ id, clase, d }) => (
    <div key={id} aria-hidden className={`cta-nube ${clase}`}>
      <svg className="cta-nube-sombra" viewBox="0 0 1 1" preserveAspectRatio="none">
        <path d={d} />
      </svg>

      <div className="cta-nube-recorte" style={{ "--nube": mascara(d) } as CSSProperties}>
        <Live className="cta-nube-cristal">
          <span className="cta-nube-mancha cta-nube-menta" />
          <span className="cta-nube-mancha cta-nube-cielo" />
          <span className="cta-nube-mancha cta-nube-hoja" />
          <span className="cta-nube-brillo" />
          <span className="malla-grano" />
        </Live>
        {/* Canto de cristal: dos trazos anchos y tenues que el recorte deja
            solo por dentro. */}
        <svg className="cta-nube-canto" viewBox="0 0 1 1" preserveAspectRatio="none">
          <path d={d} vectorEffect="non-scaling-stroke" strokeWidth="20" />
          <path d={d} vectorEffect="non-scaling-stroke" strokeWidth="7" />
        </svg>
      </div>

      <svg className="cta-nube-borde" viewBox="0 0 1 1" preserveAspectRatio="none">
        <linearGradient id={`${id}-borde`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8ff5d0" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6cc4ff" stopOpacity="0.9" />
        </linearGradient>
        <path d={d} stroke={`url(#${id}-borde)`} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  ))
}

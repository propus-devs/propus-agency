"use client"

import dynamic from "next/dynamic"
import { preload } from "react-dom"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Application, SPEObject } from "@splinetool/runtime"
import { alDescubrir, marcarEscena, marcarMotor } from "@/lib/intro-loader"

// `marcarMotor` avisa a la pantalla de carga de la portada de que el código
// del motor 3D ya está descargado (primer hito de la barra).
const Spline = dynamic(
  () =>
    import("@splinetool/react-spline").then((modulo) => {
      marcarMotor()
      return modulo
    }),
  {
    ssr: false,
    loading: () => null,
  }
)

interface SplineSceneProps {
  scene: string
  className?: string
  /** Nombre EXACTO del objeto en el árbol de Spline (sensible a mayúsculas) */
  objectName?: string
  /** Radianes de giro por píxel arrastrado */
  sensitivity?: number
  /** Tope de inclinación vertical, en radianes */
  maxTilt?: number
  /** Suavizado del seguimiento (0-1): más bajo = más inercia */
  damping?: number
  /**
   * Zona desde la que se puede agarrar y girar el logo: un círculo centrado en
   * el canvas. 1 = el círculo toca los bordes del canvas; 0.85 = el logo y un
   * pelín alrededor. Fuera de la zona no se gira nada y el texto se selecciona
   * con normalidad.
   */
  grabRadius?: number
  /** Igual, para el giro de los aros con el ratón encima: más ceñido al logo. */
  hoverRadius?: number
}

/*
 * Animación del logo. La escena trae los dos aros girando sin fin, lo que obliga
 * a redibujar el 3D todo el tiempo. Aquí se anula ese bucle y el movimiento lo
 * lleva este componente: entrada de tres vueltas que va frenando, giro ligado al
 * scroll del hero, giro mientras el ratón está encima (sin parar en táctil) y arrastre. Cuando no se mueve nada,
 * el motor se para y no dibuja.
 */

// Objetos de la escena (public/spline/). El aro horizontal gira sobre su X y el
// vertical sobre su Z; los dos ejes apuntan al mismo sitio, así que voltean como
// una moneda, en sentidos opuestos.
const ARO_HORIZONTAL = "Boolean 2"
const ARO_VERTICAL = "Boolean"

const VUELTA = Math.PI * 2

// Entrada. Los aros son simétricos: media vuelta ya se ve como una entera, así
// que las tres vueltas que se ven son 3·π. Arranca, mantiene el ritmo dos y
// dedica la última entera a frenar.
const GIRO_ENTRADA = 3 * Math.PI
/** Ritmo de crucero, en radianes por segundo (220°/s). Bajarlo = más lento. */
const VELOCIDAD_ENTRADA = (220 * Math.PI) / 180
const SEGUNDOS_ARRANQUE = 0.4
/** Tramo final que se dedica a frenar. */
const GIRO_FRENADA = Math.PI
/** Más alto = frenada más larga, con un final más perezoso. */
const CURVA_FRENADA = 1.6

const GIRO_ARRANQUE = (VELOCIDAD_ENTRADA * SEGUNDOS_ARRANQUE) / 2
const SEGUNDOS_CRUCERO = (GIRO_ENTRADA - GIRO_FRENADA - GIRO_ARRANQUE) / VELOCIDAD_ENTRADA
// Sale de exigir que la frenada empiece a la misma velocidad que el crucero.
const SEGUNDOS_FRENADA = ((CURVA_FRENADA + 1) * GIRO_FRENADA) / VELOCIDAD_ENTRADA
const SEGUNDOS_ENTRADA = SEGUNDOS_ARRANQUE + SEGUNDOS_CRUCERO + SEGUNDOS_FRENADA

/** Ángulo de la entrada a los `s` segundos de empezar. */
function giroDeEntrada(s: number) {
  if (s < SEGUNDOS_ARRANQUE) return (VELOCIDAD_ENTRADA * s * s) / (2 * SEGUNDOS_ARRANQUE)
  const enCrucero = s - SEGUNDOS_ARRANQUE
  if (enCrucero < SEGUNDOS_CRUCERO) return GIRO_ARRANQUE + VELOCIDAD_ENTRADA * enCrucero
  const frenado = Math.min((enCrucero - SEGUNDOS_CRUCERO) / SEGUNDOS_FRENADA, 1)
  return GIRO_ENTRADA - GIRO_FRENADA * Math.pow(1 - frenado, CURVA_FRENADA + 1)
}

/** Giro con el ratón encima, en radianes por segundo (70°/s). Al salir frena y
    los aros se quedan en el ángulo al que hayan llegado. */
const VELOCIDAD_VOLTEO = (70 * Math.PI) / 180
/** Lo que tarda en coger velocidad y en pararse. */
const SEGUNDOS_INERCIA_VOLTEO = 0.8
/** Giro de los aros a lo largo de todo el recorrido del hero. */
const GIRO_SCROLL = VUELTA
/** Píxeles de 3D por píxel de pantalla. Más de 2 no se aprecia y cuesta el doble. */
const MAX_DENSIDAD = 2
const EPSILON = 0.0005
/** Cuánto se sigue dibujando tras el último movimiento, para presentar el final. */
const MARGEN_MS = 200
/** Tras cargar o cambiar de tamaño el lienzo se vacía y hay que repintarlo. */
const MARGEN_REDIBUJO_MS = 1000

// Se calcula una sola vez por carga de página, fuera del render para no
// introducir impureza en el memo de abajo.
const DEV_CACHE_BUSTER =
  process.env.NODE_ENV === "development" ? Date.now().toString(36) : ""

// Piezas del motor sin tipos públicos. Comprobadas en @splinetool/runtime
// 2.0.111, versión fijada en package.json: revisar esto antes de actualizarla.
type MotorInterno = Application & {
  _renderer?: { setPixelRatio?: (densidad: number) => void }
  _resize?: (forzar: boolean) => void
}

interface Aros {
  horizontal: SPEObject
  vertical: SPEObject
  baseX: number
  baseZ: number
}

interface Motor {
  app: Application
  /** null = no se pudo tomar el control y la escena se anima sola, como antes. */
  aros: Aros | null
}

/** Vacía las acciones de arranque de la escena, para que nada reanude el bucle. */
function quitarAccionesDeInicio(raiz: unknown) {
  const visto = new Set<object>()
  const andar = (nodo: unknown, nivel: number) => {
    if (!nodo || typeof nodo !== "object" || nivel > 9) return
    if (visto.has(nodo) || ArrayBuffer.isView(nodo)) return
    visto.add(nodo)

    const { events } = nodo as { events?: unknown }
    if (Array.isArray(events)) {
      for (const evento of events as { data?: { type?: string; actions?: unknown[] } }[]) {
        if (evento.data?.type === "Start") evento.data.actions = []
      }
    }
    for (const hijo of nodo instanceof Map ? nodo.values() : Object.values(nodo)) {
      andar(hijo, nivel + 1)
    }
  }
  andar(raiz, 0)
}

/**
 * Se llama nada más cargar la escena, antes del primer fotograma: los aros están
 * aún en su postura de partida.
 */
function tomarControl(app: Application): Aros | null {
  const horizontal = app.findObjectByName(ARO_HORIZONTAL)
  const vertical = app.findObjectByName(ARO_VERTICAL)
  const eventos = app.eventManager as { deactivate?: () => void } | undefined

  if (!horizontal || !vertical || !eventos?.deactivate) {
    console.warn("[SplineScene] No se pudo tomar el control de los aros.")
    return null
  }

  quitarAccionesDeInicio((app.data as { scene?: unknown } | undefined)?.scene)
  eventos.deactivate()
  return { horizontal, vertical, baseX: horizontal.rotation.x, baseZ: vertical.rotation.z }
}

function isInteractive(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.closest("a, button, input, textarea, select, [role='button'], [contenteditable='true']") !== null
  )
}

// Bloques de texto: sobre ellos manda la selección, nunca se agarra el logo.
// Importa en móvil, donde el logo va detrás del texto del hero. Las piezas que
// el hero aún no ha mostrado (opacidad 0) siguen bajo el puntero y no cuentan:
// taparían el centro del logo.
function isTextBlock(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  if (!target.closest("h1, h2, h3, h4, h5, h6, p, li, blockquote")) return false
  // Se mira el elemento exacto bajo el puntero: en el titular la opacidad la
  // tienen los spans de dentro, no el h2.
  return target.checkVisibility?.({ checkOpacity: true, opacityProperty: true }) !== false
}

export function SplineScene({
  scene,
  className,
  objectName = "Group",
  sensitivity = 0.005,
  maxTilt = Math.PI / 6,
  damping = 0.08,
  grabRadius = 0.85,
  hoverRadius = 0.6,
}: SplineSceneProps) {
  const [motor, setMotor] = useState<Motor | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Las escenas remotas se piden en desarrollo con un parámetro único por carga:
  // al republicar en Spline la URL no cambia y prod.spline.design no manda
  // Cache-Control, así que el navegador puede servir una copia rancia. Las
  // escenas locales las revalida el propio servidor de Next.
  const sceneUrl = useMemo(() => {
    if (!DEV_CACHE_BUSTER || !/^https?:\/\//.test(scene)) return scene
    const url = new URL(scene)
    url.searchParams.set("_dev", DEV_CACHE_BUSTER)
    return url.toString()
  }, [scene])

  // La escena se pide ya, en paralelo a la descarga del motor, en vez de
  // esperar a que el motor arranque y la pida él.
  preload(sceneUrl, { as: "fetch", crossOrigin: "anonymous" })

  const onLoad = useCallback((spline: Application) => {
    // React StrictMode monta el efecto interno de react-spline dos veces en
    // dev: la primera Application se destruye antes de resolver su load().
    // Escribir sobre sus objetos no repinta nada, así que la descartamos.
    if ((spline as Application & { disposed?: boolean }).disposed) return

    const aros = tomarControl(spline)
    // Segundo hito de la pantalla de carga: la escena ya existe.
    marcarEscena()
    setMotor({ app: spline, aros })
  }, [])

  useEffect(() => {
    const envoltorio = wrapperRef.current
    if (!motor || !envoltorio) return

    const { app, aros } = motor
    const escena = envoltorio.closest(".escena")
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // En pantallas táctiles no hay hover: el giro va solo, tras la entrada.
    const sinHover = window.matchMedia("(hover: none)").matches
    let descubierto = false

    const objeto = app.findObjectByName(objectName)
    if (!objeto) {
      console.warn(
        `[SplineScene] No hay ningún objeto llamado "${objectName}" en la escena.`,
        "Nombres disponibles:",
        app.getAllObjects().map((o) => o.name)
      )
    }
    const base = objeto ? { x: objeto.rotation.x, y: objeto.rotation.y } : { x: 0, y: 0 }

    const interno = app as MotorInterno
    if (window.devicePixelRatio > MAX_DENSIDAD && interno._renderer?.setPixelRatio) {
      interno._renderer.setPixelRatio(MAX_DENSIDAD)
      interno._resize?.(true)
    }

    // Posición del scroll dentro del hero, convertida en giro de los aros.
    const giroDeScroll = () => {
      if (!escena || sinMovimiento) return 0
      const caja = escena.getBoundingClientRect()
      const recorrido = caja.height - window.innerHeight
      if (recorrido <= 0) return 0
      return Math.min(Math.max(-caja.top / recorrido, 0), 1) * GIRO_SCROLL
    }

    // `t` de la entrada va en segundos.
    const entrada = { t: 0, activa: false }
    const volteo = { angulo: 0, velocidad: 0 }
    const arrastre = { activo: false, x: 0, y: 0, desde: { x: 0, y: 0 } }
    const destino = { x: 0, y: 0 }
    const actual = { x: 0, y: 0 }
    let scroll = giroDeScroll()
    let visible = true
    let encima = false
    let frame = 0
    let antes = 0
    let pintarHasta = 0

    const aplicar = () => {
      if (aros) {
        const giro = giroDeEntrada(entrada.t) + volteo.angulo + scroll
        aros.horizontal.rotation.x = aros.baseX - giro
        aros.vertical.rotation.z = aros.baseZ + giro
      }
      if (objeto) {
        objeto.rotation.x = base.x + actual.x
        objeto.rotation.y = base.y + actual.y
      }
    }

    const encender = () => {
      if (!app.isStopped) return
      app.play()
      // play() reactiva los eventos de la escena.
      if (aros) (app.eventManager as { deactivate: () => void }).deactivate()
    }

    const paso = (ahora: number) => {
      // Con tope: tras un tirón la animación sigue donde estaba, sin saltar.
      const dt = antes ? Math.min(Math.max((ahora - antes) / 1000, 0), 0.1) : 1 / 60
      antes = ahora
      let mueve = false

      if (entrada.activa) {
        entrada.t = Math.min(entrada.t + dt, SEGUNDOS_ENTRADA)
        entrada.activa = entrada.t < SEGUNDOS_ENTRADA
        mueve = true
      }
      const girando = (encima || (sinHover && descubierto && !sinMovimiento)) && !entrada.activa
      if (girando || volteo.velocidad > 0) {
        const cambio = (VELOCIDAD_VOLTEO / SEGUNDOS_INERCIA_VOLTEO) * dt
        volteo.velocidad = girando
          ? Math.min(volteo.velocidad + cambio, VELOCIDAD_VOLTEO)
          : Math.max(volteo.velocidad - cambio, 0)
        volteo.angulo = (volteo.angulo + volteo.velocidad * dt) % VUELTA
        mueve = true
      }

      const meta = giroDeScroll()
      if (Math.abs(meta - scroll) > EPSILON) {
        // Suaviza los saltos de la rueda del ratón, igual a 60 que a 120 Hz.
        scroll += (meta - scroll) * (1 - Math.exp(-14 * dt))
        mueve = true
      }

      const dx = destino.x - actual.x
      const dy = destino.y - actual.y
      if (Math.abs(dx) > EPSILON || Math.abs(dy) > EPSILON) {
        actual.x += dx * damping
        actual.y += dy * damping
        mueve = true
      }

      if (mueve) {
        encender()
        aplicar()
        pintarHasta = Math.max(pintarHasta, ahora + MARGEN_MS)
      } else if (ahora >= pintarHasta) {
        // Reposo: ni bucle propio ni bucle del motor.
        if (aros && !app.isStopped) app.stop()
        frame = 0
        antes = 0
        return
      }
      frame = requestAnimationFrame(paso)
    }

    /** `margen`: milisegundos que hay que repintar aunque nada cambie. */
    const despertar = (margen = 0) => {
      if (!visible) return
      if (margen) {
        encender()
        aplicar()
        pintarHasta = Math.max(pintarHasta, performance.now() + margen)
      }
      if (!frame) frame = requestAnimationFrame(paso)
    }
    const redibujar = () => despertar(MARGEN_REDIBUJO_MS)

    // Fuera de pantalla no se dibuja nada: en móvil competiría con el scroll.
    const observadorVista = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) {
        redibujar()
      } else {
        cancelAnimationFrame(frame)
        frame = 0
        antes = 0
        if (!app.isStopped) app.stop()
      }
    })
    observadorVista.observe(envoltorio)

    const observadorTamano = new ResizeObserver(redibujar)
    observadorTamano.observe(envoltorio)
    window.addEventListener("resize", redibujar)
    redibujar()

    // La entrada empieza cuando la pantalla de carga deja ver la portada.
    const dejarDeEsperar =
      aros && !sinMovimiento
        ? alDescubrir(() => {
            entrada.activa = true
            descubierto = true
            despertar()
          })
        : undefined

    // Al desplazar, el logo se va de debajo del cursor sin que haya pointermove.
    const alDesplazar = () => {
      encima = false
      despertar()
    }
    const alSalir = () => {
      encima = false
    }
    if (aros && !sinMovimiento) {
      window.addEventListener("scroll", alDesplazar, { passive: true })
    }

    // El canvas no recibe eventos (pointer-events: none, para no tapar enlaces
    // ni texto), así que las zonas se calculan a mano con su rectángulo.
    const enZona = (e: PointerEvent, radio: number) => {
      if (isInteractive(e.target) || isTextBlock(e.target)) return false
      const rect = envoltorio.getBoundingClientRect()
      const alcance = (Math.min(rect.width, rect.height) / 2) * radio
      return (
        Math.hypot(
          e.clientX - (rect.left + rect.width / 2),
          e.clientY - (rect.top + rect.height / 2)
        ) <= alcance
      )
    }

    const soltar = () => {
      if (!arrastre.activo) return
      arrastre.activo = false
      document.body.style.removeProperty("cursor")
      document.body.style.removeProperty("user-select")
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !enZona(e, grabRadius)) return

      arrastre.activo = true
      arrastre.x = e.clientX
      arrastre.y = e.clientY
      // Agarramos la rotación visible, no la de destino: así el arrastre
      // continúa desde donde está el objeto y no da un salto.
      arrastre.desde = { ...actual }
      destino.x = actual.x
      destino.y = actual.y

      document.body.style.cursor = "grabbing"
      document.body.style.userSelect = "none"
    }

    const onMove = (e: PointerEvent) => {
      if (arrastre.activo) {
        destino.y = arrastre.desde.y + (e.clientX - arrastre.x) * sensitivity
        destino.x = Math.max(
          -maxTilt,
          Math.min(maxTilt, arrastre.desde.x + (e.clientY - arrastre.y) * sensitivity)
        )
        despertar()
        return
      }

      // Los aros giran mientras el ratón está sobre el logo (no al tocar).
      if (!aros || !visible || e.pointerType !== "mouse") return
      encima = enZona(e, hoverRadius)
      if (encima) despertar()
    }

    if (!sinMovimiento) {
      window.addEventListener("pointerdown", onDown)
      window.addEventListener("pointermove", onMove, { passive: true })
      window.addEventListener("pointerup", soltar)
      window.addEventListener("pointercancel", soltar)
      document.documentElement.addEventListener("pointerleave", alSalir)
    }

    return () => {
      cancelAnimationFrame(frame)
      observadorVista.disconnect()
      observadorTamano.disconnect()
      dejarDeEsperar?.()
      window.removeEventListener("resize", redibujar)
      window.removeEventListener("scroll", alDesplazar)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", soltar)
      window.removeEventListener("pointercancel", soltar)
      document.documentElement.removeEventListener("pointerleave", alSalir)
      soltar()
    }
  }, [motor, objectName, sensitivity, maxTilt, damping, grabRadius, hoverRadius])

  return (
    // El envoltorio existe desde el primer render (Spline se carga con
    // dynamic y aún no tiene nodo), así los observers se enganchan a él.
    <div ref={wrapperRef} className={className} style={{ pointerEvents: "none" }}>
      <Spline
        scene={sceneUrl}
        className="h-full w-full"
        onLoad={onLoad}
        style={{ pointerEvents: "none" }}
      />
    </div>
  )
}

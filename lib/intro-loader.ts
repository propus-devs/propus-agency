/**
 * Hitos reales de la carga del hero 3D, para la pantalla de carga de la
 * portada (components/ui/intro-loader.tsx).
 *
 * El runtime de Spline no expone progreso por bytes, así que la barra se
 * apoya en dos momentos que sí se pueden observar:
 *   - motor:  el código del motor 3D ya está descargado.
 *   - escena: la escena ha cargado y el primer frame está en marcha.
 *
 * Es un objeto de módulo a propósito: sobrevive a las navegaciones del
 * cliente (volver a la portada no repite la pantalla de carga) y se reinicia
 * solo al recargar la página. Solo se escribe desde el navegador, nunca desde
 * el servidor.
 */
export const introEstado = { motor: false, escena: false }

/* La pantalla de carga sale solo en la primera visita: al cerrarse se apunta en
   localStorage, y SCRIPT_INTRO (antes del primer pintado, en root-shell) marca
   <html> para que en las siguientes ni se vea. Citado en la política de cookies. */
const CLAVE_VISTA = "propus-intro-vista"
export const ATRIBUTO_VISTA = "data-intro-vista"
export const SCRIPT_INTRO = `try{if(localStorage.getItem("${CLAVE_VISTA}"))document.documentElement.setAttribute("${ATRIBUTO_VISTA}","")}catch(e){}`

export function recordarIntro() {
  try {
    localStorage.setItem(CLAVE_VISTA, "1")
  } catch {
    // Sin almacenamiento (modo privado estricto): la carga volverá a salir.
  }
}

export function marcarMotor() {
  introEstado.motor = true
}

export function marcarEscena() {
  introEstado.motor = true
  introEstado.escena = true
}

// La pantalla de carga ya se está yendo y la portada se ve: el logo espera a
// esto para empezar su animación de entrada, que si no pasaría tapada.
let descubierta = false
const esperando = new Set<() => void>()

export function marcarDescubierta() {
  descubierta = true
  esperando.forEach((aviso) => aviso())
  esperando.clear()
}

/** Llama a `aviso` cuando la portada se vea (ya mismo si ya se ve). */
export function alDescubrir(aviso: () => void) {
  if (descubierta) aviso()
  else esperando.add(aviso)
  return () => {
    esperando.delete(aviso)
  }
}

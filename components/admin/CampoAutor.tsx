"use client"

import { useEffect, useRef } from "react"
import { claseEtiquetaBloque, claseSelect } from "@/components/admin/campos"
import { AUTORES } from "@/lib/clientes/validacion"

/** Dónde recuerda cada navegador quién lo usa. Solo el nombre (Xexu o Jesús): nada más. */
const CLAVE = "propus-admin-hecho-por"

/**
 * «Hecho por»: el admin es una cuenta compartida y cada cambio tiene que decir
 * quién lo hace. La primera vez empieza sin elegir; después, cada navegador
 * recuerda lo último que se eligió en él (Xexu y Jesús usan cada uno el suyo),
 * para no tener que elegirlo en cada formulario. Se puede cambiar siempre.
 */
export default function CampoAutor({
  valor = "",
  id = "hecho_por",
}: {
  valor?: string
  /** Para que dos formularios en la misma pantalla no repitan el id. */
  id?: string
}) {
  const ref = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || el.value) return
    try {
      const guardado = localStorage.getItem(CLAVE)
      if (guardado && (AUTORES as readonly string[]).includes(guardado)) el.value = guardado
    } catch {
      // Sin almacenamiento (modo privado estricto): se elige a mano, como antes.
    }
  }, [])

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={claseEtiquetaBloque}>
        Hecho por
      </label>
      <select
        ref={ref}
        id={id}
        name="hecho_por"
        required
        defaultValue={valor}
        onChange={(e) => {
          try {
            localStorage.setItem(CLAVE, e.target.value)
          } catch {
            // Igual que arriba: si no se puede recordar, no pasa nada.
          }
        }}
        className={`${claseSelect} w-44`}
      >
        <option value="" disabled>
          Elige quién eres…
        </option>
        {AUTORES.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
    </div>
  )
}

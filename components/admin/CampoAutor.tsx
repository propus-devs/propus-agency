import { claseEtiquetaBloque, claseSelect } from "@/components/admin/campos"
import { AUTORES } from "@/lib/clientes/validacion"

/**
 * «Hecho por»: el admin es una cuenta compartida y cada cambio tiene que decir
 * quién lo hace. Empieza sin elegir a propósito, para que sea una decisión
 * consciente y no un valor que se queda puesto.
 */
export default function CampoAutor({
  valor = "",
  id = "hecho_por",
}: {
  valor?: string
  /** Para que dos formularios en la misma pantalla no repitan el id. */
  id?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={claseEtiquetaBloque}>
        Hecho por
      </label>
      <select id={id} name="hecho_por" required defaultValue={valor} className={`${claseSelect} w-44`}>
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

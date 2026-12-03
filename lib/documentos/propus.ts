import "server-only"
import type { DatosPropus } from "./montaje"

/**
 * Datos de quien emite los documentos (la entidad que contrata). Salen del
 * entorno y no del código: este repositorio es público y la identificación
 * fiscal y el domicilio van en las variables de Easypanel (en local,
 * `.env.local`). Ver `.env.example`.
 */
export function datosPropus(): DatosPropus & { completo: boolean } {
  const limpio = (v: string | undefined) => (v ?? "").trim()
  const datos = {
    nombre: limpio(process.env.EMPRESA_NOMBRE),
    identificacion: limpio(process.env.EMPRESA_IDENTIFICACION),
    domicilio: limpio(process.env.EMPRESA_DOMICILIO),
    correo: limpio(process.env.EMPRESA_CORREO),
    // Quién firma por la empresa y con qué cargo: salen en el bloque de firmas y en las
    // variables {{propus_representante}} y {{propus_cargo}}. Opcionales para el borrador.
    representante: limpio(process.env.EMPRESA_REPRESENTANTE),
    cargo: limpio(process.env.EMPRESA_CARGO),
  }
  // Sin nombre, identificación y domicilio un contrato no se puede emitir; el correo es opcional.
  return { ...datos, completo: Boolean(datos.nombre && datos.identificacion && datos.domicilio) }
}

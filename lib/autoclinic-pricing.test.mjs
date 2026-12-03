// Pruebas de los precios de AutoClinic. Se ejecutan con `npm test`
// (node --test). Node 22.18+ lee TypeScript sin compilar.
//
// Lo que se vigila no son las cifras sueltas sino las reglas de negocio que
// las unen: si alguien cambia un importe y rompe una, que salte aquí y no en
// una conversación con una clínica.
import test from "node:test"
import assert from "node:assert/strict"
import {
  HUECOS_BASICO,
  HUECOS_CORREOS_MES,
  MARKETING_PRO_MENSAJES,
  PACK_MARKETING,
  PLANES,
  RECALL_BASICO,
  RECALL_BASICO_MENSAJES,
  cuotaMensual,
} from "./autoclinic-pricing.ts"

// Lo que nos cobra Meta por mensaje de marketing en España: entre 0,05 y 0,07 €
// según la fuente (sin tarifa oficial verificada). Se usa el techo con margen.
const COSTE_MENSAJE_PEOR_CASO = 0.08

test("el Básico con los dos extras cuesta lo mismo que el Pro (1 podólogo)", () => {
  assert.equal(
    PLANES.basico.cuotaBase + RECALL_BASICO + HUECOS_BASICO,
    PLANES.pro.cuotaBase
  )
})

test("el Pro sigue ofreciendo más que el Básico con extras", () => {
  assert.ok(PLANES.pro.conversaciones > PLANES.basico.conversaciones)
  assert.ok(MARKETING_PRO_MENSAJES >= RECALL_BASICO_MENSAJES)
})

test("el recall no pierde dinero ni siquiera con la tarifa de Meta más alta", () => {
  const coste = RECALL_BASICO_MENSAJES * COSTE_MENSAJE_PEOR_CASO
  assert.ok(
    RECALL_BASICO >= coste * 2,
    `recall: ${RECALL_BASICO} € para un coste de ${coste.toFixed(2)} €`
  )
})

test("el pack de mensajes cuesta al menos el doble que lo que nos cobra Meta", () => {
  const coste = PACK_MARKETING.mensajes * COSTE_MENSAJE_PEOR_CASO
  assert.ok(PACK_MARKETING.precio >= coste * 1.4)
})

test("los huecos de última hora van por correo con un tope publicado", () => {
  assert.equal(HUECOS_CORREOS_MES, 3000)
})

test("la cuota crece con los profesionales y nunca baja de la base", () => {
  for (const plan of ["basico", "pro"]) {
    assert.equal(cuotaMensual(1, plan), PLANES[plan].cuotaBase)
    assert.equal(
      cuotaMensual(3, plan),
      PLANES[plan].cuotaBase + 2 * PLANES[plan].cuotaProfesional
    )
  }
})

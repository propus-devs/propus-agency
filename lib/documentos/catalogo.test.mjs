// Pruebas del catálogo de tarifas y de las plantillas de serie. Se ejecutan con `npm test`.
import test from "node:test"
import assert from "node:assert/strict"
import { PLANTILLAS_SERIE, TARIFAS, plantillaSerie, tarifasDe } from "./catalogo.ts"
import { PLANES } from "../autoclinic-pricing.ts"
import { codigoValido } from "../clausulas/validacion.ts"
import { PERIODICIDADES, SERVICIOS, TIPOS_DOCUMENTO } from "./modelo.ts"

test("cada tarifa es una partida válida y su id no se repite", () => {
  const ids = new Set()
  for (const t of TARIFAS) {
    assert.ok(!ids.has(t.id), `id repetido: ${t.id}`)
    ids.add(t.id)
    assert.ok(SERVICIOS.includes(t.servicio))
    assert.ok(PERIODICIDADES.includes(t.partida.periodicidad))
    assert.ok(Number.isInteger(t.partida.precioCent) && t.partida.precioCent > 0)
    assert.ok(t.partida.cantidad >= 1)
    if (t.partida.valorCent !== undefined) assert.ok(t.partida.valorCent > t.partida.precioCent, t.id)
  }
})

test("los precios de AutoClinic son los mismos que publica la web", () => {
  const precio = (id) => TARIFAS.find((t) => t.id === id).partida.precioCent
  assert.equal(precio("ac-basico"), PLANES.basico.cuotaBase * 100)
  assert.equal(precio("ac-basico-prof"), PLANES.basico.cuotaProfesional * 100)
  assert.equal(precio("ac-pro"), PLANES.pro.cuotaBase * 100)
  assert.equal(precio("ac-pro-prof"), PLANES.pro.cuotaProfesional * 100)
})

test("RuralProp: el Pro anual equivale a 15,50 € al mes", () => {
  const anual = TARIFAS.find((t) => t.id === "rp-pro-anual").partida
  assert.equal(anual.periodicidad, "anual")
  assert.equal(anual.precioCent, 18600)
  assert.equal(tarifasDe("diseno_web").length, 0)
})

test("plantillas de serie: códigos válidos, sin repetir y con partidas del catálogo", () => {
  for (const p of PLANTILLAS_SERIE) {
    assert.ok(TIPOS_DOCUMENTO.includes(p.tipo))
    assert.equal(new Set(p.codigos).size, p.codigos.length, `${p.id} repite un código`)
    for (const c of p.codigos) assert.ok(codigoValido(c), `${p.id}: ${c}`)
    for (const nombre of Object.keys(p.contenido.variables)) assert.match(nombre, /^[a-z][a-z0-9_]{0,40}$/)
  }
  const contrato = plantillaSerie("ruralprop-contrato")
  // Los anexos van al final y la cláusula de impuestos se elige a mano.
  assert.deepEqual(contrato.codigos.slice(-4), ["ANX-01", "ANX-02", "ANX-03", "ANX-04"])
  assert.ok(!contrato.codigos.includes("FIS-01") && !contrato.codigos.includes("FIS-02"))
  assert.equal(plantillaSerie("no-existe"), null)
})

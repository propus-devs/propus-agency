// Pruebas del catálogo de tarifas y de las plantillas de serie. Se ejecutan con `npm test`.
import test from "node:test"
import assert from "node:assert/strict"
import { PLANTILLAS_SERIE, TARIFAS, partidasDePlan, plantillaSerie, tarifasDe } from "./catalogo.ts"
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

test("RuralProp Plan A: altas, cuotas y pago anual de 10 meses", () => {
  const p = (id) => TARIFAS.find((t) => t.id === id).partida
  assert.deepEqual([p("rp-a-alta-1"), p("rp-a-alta-2-5"), p("rp-a-alta-6")].map((x) => x.precioCent), [25000, 35000, 45000])
  assert.deepEqual(
    [p("rp-a-cuota-1"), p("rp-a-cuota-2-3"), p("rp-a-cuota-4-5"), p("rp-a-cuota-6")].map((x) => x.precioCent),
    [2900, 3900, 4900, 5900]
  )
  // Pagar el año por adelantado son 10 meses: dos gratis.
  for (const [anual, mensual] of [["rp-a-anual-1", "rp-a-cuota-1"], ["rp-a-anual-2-3", "rp-a-cuota-2-3"], ["rp-a-anual-4-5", "rp-a-cuota-4-5"], ["rp-a-anual-6", "rp-a-cuota-6"]]) {
    assert.equal(p(anual).periodicidad, "anual")
    assert.equal(p(anual).precioCent, p(mensual).precioCent * 10, anual)
  }
  assert.equal(p("rp-a-bono-3h").precioCent, 10000)
  assert.equal(p("rp-a-hora").precioCent, 4000)
})

test("elegir el plan: alta y cuota se mezclan, con extras y precio propio", () => {
  // El caso de un cliente con 5 apartamentos al que se le mantiene el alta de 250 €.
  const r = partidasDePlan({ alta: "rp-a-alta-web", cuota: "rp-a-cuota-4-5", extras: ["rp-a-bono-3h"] })
  assert.ok(r.ok)
  assert.deepEqual(r.partidas.map((x) => [x.periodicidad, x.precioCent]), [["unico", 25000], ["mensual", 4900], ["unico", 10000]])

  // Mezclar planes: el alta del A con la cuota del B.
  const mezcla = partidasDePlan({ alta: "rp-a-alta-1", cuota: "rp-basico" })
  assert.ok(mezcla.ok)
  assert.deepEqual(mezcla.partidas.map((x) => x.precioCent), [25000, 1000])

  // Un precio propio sustituye al de lista, sin tocar la tarifa del catálogo.
  const propio = partidasDePlan({ alta: "rp-a-alta-2-5", precioAltaCent: 25000, cuota: "rp-a-cuota-2-3", precioCuotaCent: 3500 })
  assert.ok(propio.ok)
  assert.deepEqual(propio.partidas.map((x) => x.precioCent), [25000, 3500])
  assert.equal(TARIFAS.find((t) => t.id === "rp-a-alta-2-5").partida.precioCent, 35000)

  // Solo una de las dos cosas, o ninguna.
  assert.deepEqual(partidasDePlan({ cuota: "rp-a-anual-1" }).partidas.map((x) => x.periodicidad), ["anual"])
  assert.deepEqual(partidasDePlan({}).partidas, [])
  assert.deepEqual(partidasDePlan({ alta: "", cuota: "  ", extras: [] }).partidas, [])

  // Un extra repetido no se duplica.
  assert.equal(partidasDePlan({ extras: ["rp-a-hora", "rp-a-hora"] }).partidas.length, 1)

  // Las partidas son copias: editar una no cambia el catálogo.
  r.partidas[0].precioCent = 1
  assert.equal(TARIFAS.find((t) => t.id === "rp-a-alta-web").partida.precioCent, 25000)
})

test("elegir el plan: rechaza tarifas ajenas o con otro papel y precios malos", () => {
  const error = (e) => partidasDePlan(e).error
  assert.equal(error({ alta: "no-existe" }), "plan-tarifa")
  assert.equal(error({ alta: "rp-a-cuota-1" }), "plan-tarifa") // una cuota no vale como alta
  assert.equal(error({ cuota: "rp-a-alta-1" }), "plan-tarifa")
  assert.equal(error({ alta: "ac-basico" }), "plan-tarifa") // de otro servicio
  assert.equal(error({ extras: ["rp-a-alta-1"] }), "plan-tarifa")
  assert.equal(error({ precioAltaCent: 25000 }), "plan-precio-sin-tarifa")
  assert.equal(error({ cuota: "rp-a-cuota-1", precioAltaCent: 25000 }), "plan-precio-sin-tarifa")
  for (const malo of [0, -5, 12.5, 100_000_001]) assert.equal(error({ alta: "rp-a-alta-1", precioAltaCent: malo }), "plan-precio")
})

test("las tarifas con grupo cubren alta, cuota y extra, y las plantillas de serie usan tarifas del catálogo", () => {
  const grupos = new Set(tarifasDe("ruralprop").map((t) => t.grupo))
  assert.deepEqual([...grupos].sort(), ["alta", "cuota", "extra"])
  // Lo que no es de RuralProp no se ofrece en el selector de plan.
  assert.ok(TARIFAS.filter((t) => t.servicio !== "ruralprop").every((t) => t.grupo === undefined))
  const a = plantillaSerie("ruralprop-presupuesto-a")
  assert.equal(a.tipo, "presupuesto")
  assert.deepEqual(a.contenido.partidas.map((x) => x.precioCent), [25000, 2900])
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

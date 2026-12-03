// Pruebas de las reglas puras del alta de clientes por enlace. `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import {
  CAMPOS_ALTA,
  DIAS_ENLACE,
  DIAS_REVISION,
  caducidad,
  huellaDe,
  leerAlta,
  leerNota,
  seBorraEl,
  tokenConForma,
  tokenNuevo,
  valoresGuardados,
} from "./altas.ts"

const DIA = 86_400_000
const lectorDe = (datos) => (campo) => datos[campo] ?? ""

test("el código del enlace: 43 caracteres base64url, distinto cada vez", () => {
  const a = tokenNuevo()
  const b = tokenNuevo()
  assert.equal(a.length, 43)
  assert.ok(tokenConForma(a))
  assert.notEqual(a, b)
  assert.equal(tokenConForma("corto"), false)
  assert.equal(tokenConForma(`${a.slice(0, 42)}/`), false)
})

test("solo se guarda la huella: 64 hexadecimales, siempre la misma para el mismo código", () => {
  const t = tokenNuevo()
  assert.match(huellaDe(t), /^[0-9a-f]{64}$/)
  assert.equal(huellaDe(t), huellaDe(t))
  assert.notEqual(huellaDe(t), huellaDe(tokenNuevo()))
  assert.ok(!huellaDe(t).includes(t))
})

test("plazos: el enlace caduca a los 7 días y el alta sin revisar se borra a los 30", () => {
  const ahora = new Date("2026-12-03T10:00:00Z")
  assert.equal(DIAS_ENLACE, 7)
  assert.equal(DIAS_REVISION, 30)
  assert.equal(caducidad(ahora).getTime() - ahora.getTime(), 7 * DIA)
  assert.equal(seBorraEl(ahora).getTime() - ahora.getTime(), 30 * DIA)
})

test("la nota interna se recorta y tiene tope", () => {
  assert.deepEqual(leerNota("  Casa   El Pinar  "), { ok: true, nota: "Casa El Pinar" })
  assert.deepEqual(leerNota("x".repeat(81)), { ok: false, error: "alta-nota-larga" })
})

const empresa = {
  tipo_persona: "sociedad",
  nif: "b-12.345.674",
  nombre_fiscal: "Casa Rural Ejemplo S.L.",
  actividad_economica: "on",
  email: "hola@ejemplo.es",
}

test("leerAlta: mismas reglas que la ficha, sin notas internas aunque las manden", () => {
  const r = leerAlta(lectorDe({ ...empresa, notas: "intento colar una nota", hecho_por: "Xexu" }))
  assert.equal(r.ok, true)
  assert.deepEqual(Object.keys(r.valores).sort(), [...CAMPOS_ALTA].sort())
  assert.equal(r.valores.nif, "B12345674")
  assert.equal(r.valores.pais, "España")
  assert.equal(r.valores.actividad_economica, "on")
  assert.equal("notas" in r.valores, false)
})

test("leerAlta rechaza lo mismo que la ficha", () => {
  assert.deepEqual(leerAlta(lectorDe({ ...empresa, nif: "B12345678" })), { ok: false, error: "cliente-nif-invalido" })
  assert.deepEqual(leerAlta(lectorDe({ ...empresa, actividad_economica: "" })), {
    ok: false,
    error: "cliente-sin-actividad",
  })
  assert.deepEqual(leerAlta(lectorDe({ ...empresa, tipo_persona: "persona_fisica", nif: "12345678Z" })), {
    ok: false,
    error: "cliente-sin-dato-actividad",
  })
  assert.deepEqual(leerAlta(lectorDe({ ...empresa, email: "no-es-un-correo" })), { ok: false, error: "cliente-email" })
})

test("lo guardado se lee con cuidado: solo campos conocidos y de texto", () => {
  assert.deepEqual(valoresGuardados({ nif: "B12345674", notas: "x", raro: 1, email: 7 }), { nif: "B12345674" })
  assert.deepEqual(valoresGuardados(null), {})
  assert.deepEqual(valoresGuardados("texto"), {})
})

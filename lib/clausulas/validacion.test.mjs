// Pruebas de la validación de cláusulas. Se ejecutan con `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import {
  codigoValido,
  esFechaIso,
  extraerVariables,
  hayVariablesMalEscritas,
  leerClausula,
  leerTextoClausula,
  leerValidacion,
  normalizarCodigo,
} from "./validacion.ts"

const de = (obj) => (campo) => (obj[campo] ?? "").toString().trim()

test("códigos: dos a cinco letras, guion y dos cifras", () => {
  for (const ok of ["RESP-01", "PAG-02", "SOP-04", "DAT-10", "ABCDE-99"]) assert.ok(codigoValido(ok), ok)
  for (const mal of ["R-01", "RESP-1", "RESP01", "resp-01", "RESP-001", "ABCDEF-01", "", "RE5P-01"]) {
    assert.equal(codigoValido(mal), false, mal)
  }
  assert.equal(normalizarCodigo(" resp - 01 "), "RESP-01")
})

test("variables: se extraen sin repetir y en orden", () => {
  const texto = "El plazo es de {{plazo_dias}} días y el importe {{ importe }}. Otra vez {{plazo_dias}}."
  assert.deepEqual(extraerVariables(texto), ["plazo_dias", "importe"])
  assert.deepEqual(extraerVariables("sin variables"), [])
})

test("variables mal escritas se detectan", () => {
  assert.equal(hayVariablesMalEscritas("bien {{plazo}}"), false)
  assert.equal(hayVariablesMalEscritas("mal {{Plazo}}"), true)
  assert.equal(hayVariablesMalEscritas("mal {{plazo"), true)
  assert.equal(hayVariablesMalEscritas("mal plazo}}"), true)
  assert.equal(hayVariablesMalEscritas("llaves sueltas { así } valen"), false)
})

test("una cláusula nueva pasa con código normalizado", () => {
  const r = leerClausula(de({ codigo: "resp-01", titulo: "Responsabilidad", texto: "Texto {{tope}}." }))
  assert.equal(r.ok, true)
  assert.equal(r.clausula.codigo, "RESP-01")
})

test("faltan el código o el título; el texto largo o con variables rotas se rechaza", () => {
  assert.equal(leerClausula(de({ codigo: "mal", titulo: "T" })).error, "clausula-codigo")
  assert.equal(leerClausula(de({ codigo: "RESP-01", titulo: "" })).error, "clausula-titulo")
  assert.equal(leerClausula(de({ codigo: "RESP-01", titulo: "T", texto: "x".repeat(12001) })).error, "clausula-largo")
  assert.equal(leerTextoClausula(de({ titulo: "T", texto: "{{Mal}}" })).error, "clausula-variable")
})

test("un borrador puede tener el texto vacío (todavía no se ha escrito)", () => {
  assert.equal(leerClausula(de({ codigo: "RESP-01", titulo: "Responsabilidad" })).ok, true)
})

test("fechas ISO: solo las que existen", () => {
  assert.ok(esFechaIso("2026-11-25"))
  assert.ok(esFechaIso("2028-02-29"))
  assert.equal(esFechaIso("2026-02-30"), false)
  assert.equal(esFechaIso("2026-13-01"), false)
  assert.equal(esFechaIso("25/11/2026"), false)
})

test("validar: hace falta el asesor y una fecha que no sea futura", () => {
  const hoy = "2026-11-25"
  const bien = leerValidacion(de({ validada_por: "Gestoría Ejemplo", validada_en: "2026-11-24" }), hoy)
  assert.equal(bien.ok, true)
  assert.equal(bien.validadaPor, "Gestoría Ejemplo")
  assert.equal(leerValidacion(de({ validada_por: "", validada_en: "2026-11-24" }), hoy).error, "clausula-asesor")
  assert.equal(leerValidacion(de({ validada_por: "A", validada_en: "2026-11-26" }), hoy).error, "clausula-fecha")
  assert.equal(leerValidacion(de({ validada_por: "A", validada_en: "ayer" }), hoy).error, "clausula-fecha")
  // El mismo día vale.
  assert.equal(leerValidacion(de({ validada_por: "A", validada_en: hoy }), hoy).ok, true)
})

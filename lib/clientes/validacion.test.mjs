// Pruebas de la validación de clientes del generador de contratos. Se ejecutan
// con `npm test` (node --test). Node 22.18+ lee TypeScript sin compilar.
import test from "node:test"
import assert from "node:assert/strict"
import {
  CAMPOS_CLIENTE,
  camposCambiados,
  leerAutor,
  leerCliente,
  nifEspanolValido,
  normalizarNif,
  valoresDeCliente,
  valoresEscritos,
} from "./validacion.ts"

/** Formulario válido de una sociedad; cada prueba cambia lo que le interesa. */
function formulario(extra = {}) {
  const base = {
    tipo_persona: "sociedad",
    nombre_fiscal: "Clínica Ejemplo S.L.",
    nif: "A28017895",
    actividad_economica: "on",
    ...extra,
  }
  return (campo) => (base[campo] ?? "").toString().trim()
}

test("NIF: DNI, NIE y CIF con su dígito de control", () => {
  assert.ok(nifEspanolValido("12345678Z"))
  assert.ok(nifEspanolValido("X1234567L"))
  assert.ok(nifEspanolValido("A28017895"))
  // Con espacios, guiones y minúsculas también.
  assert.ok(nifEspanolValido(" a-28.017.895 "))
})

test("NIF: se rechazan los que tienen mal la letra o el control", () => {
  assert.equal(nifEspanolValido("12345678A"), false)
  assert.equal(nifEspanolValido("X1234567A"), false)
  assert.equal(nifEspanolValido("A28017896"), false)
  assert.equal(nifEspanolValido("1234"), false)
  assert.equal(nifEspanolValido(""), false)
  assert.equal(nifEspanolValido("ZZZ"), false)
})

test("NIF: normalizar quita separadores y pasa a mayúsculas", () => {
  assert.equal(normalizarNif(" b-12.345 678 "), "B12345678")
})

test("un cliente correcto pasa y el NIF queda normalizado", () => {
  const r = leerCliente(formulario({ nif: "a-28017895", email: "info@ejemplo.es", telefono: "+34 600 111 222" }))
  assert.equal(r.ok, true)
  assert.equal(r.cliente.nif, "A28017895")
  assert.equal(r.cliente.pais, "España")
  assert.equal(r.cliente.tipoPersona, "sociedad")
})

test("sin la declaración de actividad económica no se registra a nadie", () => {
  const r = leerCliente(formulario({ actividad_economica: "" }))
  assert.deepEqual(r, { ok: false, error: "cliente-sin-actividad" })
})

test("una persona física necesita un dato objetivo de su actividad", () => {
  const sin = leerCliente(formulario({ tipo_persona: "persona_fisica", nif: "12345678Z" }))
  assert.deepEqual(sin, { ok: false, error: "cliente-sin-dato-actividad" })
  const con = leerCliente(
    formulario({ tipo_persona: "persona_fisica", nif: "12345678Z", dato_actividad: "Alta en el RETA, IAE 8512" })
  )
  assert.equal(con.ok, true)
})

test("una sociedad no necesita dato de actividad", () => {
  assert.equal(leerCliente(formulario()).ok, true)
})

test("faltan el tipo, el nombre o el NIF", () => {
  assert.equal(leerCliente(formulario({ tipo_persona: "otro" })).error, "cliente-tipo")
  assert.equal(leerCliente(formulario({ nombre_fiscal: "" })).error, "cliente-nombre")
  assert.equal(leerCliente(formulario({ nif: "" })).error, "cliente-nif")
})

test("un NIF español mal escrito se rechaza, pero uno extranjero se acepta tal cual", () => {
  assert.equal(leerCliente(formulario({ nif: "A28017896" })).error, "cliente-nif-invalido")
  assert.equal(leerCliente(formulario({ nif: "PT501234567", pais: "Portugal" })).ok, true)
  // Con «españa» en minúsculas y sin tilde sigue contando como España.
  assert.equal(leerCliente(formulario({ nif: "A28017896", pais: "espana" })).error, "cliente-nif-invalido")
})

test("correo y teléfono, solo si se escriben, tienen que tener forma", () => {
  assert.equal(leerCliente(formulario({ email: "no-es-un-correo" })).error, "cliente-email")
  assert.equal(leerCliente(formulario({ telefono: "abc" })).error, "cliente-telefono")
  assert.equal(leerCliente(formulario({ email: "", telefono: "" })).ok, true)
})

test("un campo desmesurado se rechaza", () => {
  assert.equal(leerCliente(formulario({ notas: "x".repeat(2001) })).error, "cliente-largo")
  assert.equal(leerCliente(formulario({ nombre_fiscal: "x".repeat(201) })).error, "cliente-largo")
})

test("el historial dice qué campos cambiaron, no sus valores", () => {
  const antes = leerCliente(formulario({ email: "a@ejemplo.es" })).cliente
  const despues = leerCliente(formulario({ email: "b@ejemplo.es", telefono: "600111222" })).cliente
  assert.deepEqual(camposCambiados(antes, despues), ["correo", "teléfono"])
  assert.deepEqual(camposCambiados(antes, antes), [])
})

test("editar un cliente guardado devuelve exactamente lo mismo", () => {
  const original = leerCliente(
    formulario({ email: "a@ejemplo.es", direccion: "Calle Mayor 1", notas: "Llamar por la tarde" })
  ).cliente
  const valores = valoresDeCliente(original)
  const otra = leerCliente((campo) => valores[campo] ?? "")
  assert.equal(otra.ok, true)
  assert.deepEqual(otra.cliente, original)
})

test("lo escrito se conserva campo a campo para volver a pintar el formulario", () => {
  const valores = valoresEscritos(formulario({ nombre_fiscal: "Mi clínica", hecho_por: "Xexu" }))
  assert.equal(valores.nombre_fiscal, "Mi clínica")
  assert.equal(valores.hecho_por, "Xexu")
  assert.equal(valores.notas, "")
  assert.ok(CAMPOS_CLIENTE.every((c) => c in valores))
})

test("quién lo hace: solo Xexu o Jesús", () => {
  assert.equal(leerAutor("Xexu"), "Xexu")
  assert.equal(leerAutor("Jesús"), "Jesús")
  assert.equal(leerAutor(""), null)
  assert.equal(leerAutor("Jesus"), null)
  assert.equal(leerAutor("otro"), null)
})

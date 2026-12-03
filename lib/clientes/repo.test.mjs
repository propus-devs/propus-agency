// Pruebas del repositorio de clientes contra el esquema REAL (PGlite en memoria, migraciones 001-006).
// Se ejecutan con `npm test` (node --test). Comprueban las reglas que impone la base, no solo el código.
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import { leerCliente } from "./validacion.ts"

const repo = await import("./repo.ts")
const { db } = await import("../db/pruebas/db-falsa.mjs")

function datos(extra = {}) {
  const base = {
    tipo_persona: "sociedad",
    nombre_fiscal: "Clínica Ejemplo S.L.",
    nif: "A28017895",
    actividad_economica: "on",
    email: "info@ejemplo.es",
    ...extra,
  }
  const r = leerCliente((c) => (base[c] ?? "").toString())
  assert.ok(r.ok, JSON.stringify(r))
  return r.cliente
}

let id

test("crear un cliente deja el evento «creado» con su autor", async () => {
  id = await repo.crearCliente(datos(), "Xexu")
  assert.match(id, /^[0-9a-f-]{36}$/)
  const ev = await repo.listarEventosCliente(id)
  assert.equal(ev.length, 1)
  assert.equal(ev[0].evento, "creado")
  assert.equal(ev[0].hechoPor, "Xexu")
})

test("leerlo devuelve los mismos datos", async () => {
  const c = await repo.obtenerCliente(id)
  assert.equal(c.nombreFiscal, "Clínica Ejemplo S.L.")
  assert.equal(c.nif, "A28017895")
  assert.equal(c.pais, "España")
  assert.equal(c.creadoPor, "Xexu")
})

test("un NIF repetido se detecta", async () => {
  await assert.rejects(
    () => repo.crearCliente(datos({ nombre_fiscal: "Otra" }), "Jesús"),
    (e) => repo.esNifRepetido(e)
  )
})

test("modificar anota quién y qué campos, sin guardar valores", async () => {
  const ok = await repo.actualizarCliente(id, datos({ email: "nuevo@ejemplo.es", telefono: "600111222" }), "Jesús")
  assert.equal(ok, true)
  const ev = await repo.listarEventosCliente(id)
  assert.equal(ev.length, 2)
  assert.equal(ev[0].evento, "modificado")
  assert.equal(ev[0].hechoPor, "Jesús")
  assert.equal(ev[0].detalle, "correo, teléfono")
  assert.ok(!ev[0].detalle.includes("nuevo@"))
  assert.equal((await repo.obtenerCliente(id)).email, "nuevo@ejemplo.es")
})

test("guardar sin cambios no escribe ni anota nada", async () => {
  const antes = (await repo.listarEventosCliente(id)).length
  assert.equal(await repo.actualizarCliente(id, datos({ email: "nuevo@ejemplo.es", telefono: "600111222" }), "Xexu"), true)
  assert.equal((await repo.listarEventosCliente(id)).length, antes)
})

test("actualizar un cliente que no existe devuelve false", async () => {
  assert.equal(await repo.actualizarCliente("00000000-0000-0000-0000-000000000000", datos(), "Xexu"), false)
})

test("el buscador encuentra por nombre y por NIF, y trata % y _ como texto", async () => {
  await repo.crearCliente(
    datos({ nombre_fiscal: "Casa Rural 100% Verde", nif: "12345678Z", tipo_persona: "persona_fisica", dato_actividad: "Registro turístico 123" }),
    "Xexu"
  )
  assert.equal((await repo.listarClientes("clínica")).length, 1)
  assert.equal((await repo.listarClientes("12345678z")).length, 1)
  assert.equal((await repo.listarClientes("100%")).length, 1)
  assert.equal((await repo.listarClientes("%")).length, 1) // solo el que lleva un «%» de verdad
  assert.equal((await repo.listarClientes("")).length, 2)
})

test("la base impide un cliente sin actividad económica, aunque se salte la validación", async () => {
  await assert.rejects(() =>
    db.query(`insert into clientes (tipo_persona, nombre_fiscal, nif, actividad_economica, creado_por) values ('sociedad','X','B11111111', false, 'Xexu')`)
  )
})

test("la base impide una persona física sin dato de actividad", async () => {
  await assert.rejects(() =>
    db.query(`insert into clientes (tipo_persona, nombre_fiscal, nif, actividad_economica, creado_por) values ('persona_fisica','Y','11111111H', true, 'Xexu')`)
  )
})

test("la base solo admite a Xexu o a Jesús como autores", async () => {
  await assert.rejects(() => repo.crearCliente(datos({ nombre_fiscal: "Z", nif: "B12345674" }), "Otro"))
})

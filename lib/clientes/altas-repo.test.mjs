// Pruebas del alta de clientes por enlace contra el esquema REAL (PGlite en memoria, todas las
// migraciones). Se ejecutan con `npm test` (node --test).
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import { leerAlta } from "./altas.ts"
import { leerCliente } from "./validacion.ts"

const altas = await import("./altas-repo.ts")
const clientes = await import("./repo.ts")
const { db } = await import("../db/pruebas/db-falsa.mjs")

const DIA = 86_400_000
const hace = (dias) => new Date(Date.now() - dias * DIA)
const lectorDe = (datos) => (campo) => datos[campo] ?? ""

function valores(nif = "B12345674", nombre = "Casa Rural Ejemplo S.L.") {
  const r = leerAlta(lectorDe({ tipo_persona: "sociedad", nif, nombre_fiscal: nombre, actividad_economica: "on" }))
  assert.equal(r.ok, true)
  return r.valores
}

/** Lo que hace el admin al revisar: los valores del alta pasan por la validación de la ficha. */
function datosCliente(v) {
  const r = leerCliente(lectorDe(v))
  assert.equal(r.ok, true)
  return r.cliente
}

test("un enlace nuevo está abierto y en la base no queda el código, solo su huella", async () => {
  const { token, caducaEn } = await altas.crearEnlace("Casa El Pinar", "Xexu")
  assert.equal(await altas.estadoEnlace(token), "abierto")
  assert.ok(caducaEn.getTime() - Date.now() > 6.9 * DIA)
  const { rows } = await db.query("select * from altas_cliente")
  assert.ok(!JSON.stringify(rows).includes(token))
  assert.equal(await altas.estadoEnlace("x".repeat(43)), "no-valido")
  assert.equal(await altas.estadoEnlace("mal/formado"), "no-valido")
})

test("se rellena una sola vez", async () => {
  const { token } = await altas.crearEnlace("", "Jesús")
  assert.equal(await altas.recibirAlta(token, valores()), true)
  assert.equal(await altas.estadoEnlace(token), "usado")
  assert.equal(await altas.recibirAlta(token, valores("A28017895", "Otra S.A.")), false)
  const [alta] = (await altas.listarAltas()).filter((a) => a.enviadoEn)
  assert.equal(alta.valores.nombre_fiscal, "Casa Rural Ejemplo S.L.")
})

test("un enlace caducado no se puede usar", async () => {
  const { token } = await altas.crearEnlace("", "Xexu", hace(8))
  assert.equal(await altas.estadoEnlace(token), "no-valido")
  assert.equal(await altas.recibirAlta(token, valores()), false)
})

test("aceptar crea el cliente, anota de dónde viene y borra el alta en el acto", async () => {
  const { token } = await altas.crearEnlace("", "Xexu")
  await altas.recibirAlta(token, valores("A28017895", "Hostal Ejemplo S.A."))
  const alta = (await altas.listarAltas()).find((a) => a.valores?.nif === "A28017895")
  const clienteId = await altas.aceptarAlta(alta.id, datosCliente(alta.valores), "Jesús")
  assert.ok(clienteId)
  const cliente = await clientes.obtenerCliente(clienteId)
  assert.equal(cliente.nombreFiscal, "Hostal Ejemplo S.A.")
  assert.equal(cliente.creadoPor, "Jesús")
  const [evento] = await clientes.listarEventosCliente(clienteId)
  assert.equal(evento.evento, "creado")
  assert.equal(evento.detalle, "desde un enlace de alta")
  assert.equal(await altas.obtenerAlta(alta.id), null)
  // La otra persona ya no puede aceptarla otra vez.
  assert.equal(await altas.aceptarAlta(alta.id, datosCliente(alta.valores), "Xexu"), null)
})

test("con un NIF ya registrado no se crea nada y el alta sigue ahí", async () => {
  const { token } = await altas.crearEnlace("", "Xexu")
  await altas.recibirAlta(token, valores("A28017895", "Repetida S.A."))
  const alta = (await altas.listarAltas()).find((a) => a.valores?.nombre_fiscal === "Repetida S.A.")
  await assert.rejects(altas.aceptarAlta(alta.id, datosCliente(alta.valores), "Xexu"), (e) => clientes.esNifRepetido(e))
  assert.ok(await altas.obtenerAlta(alta.id))
  assert.equal(await altas.borrarAlta(alta.id), true)
  assert.equal(await altas.borrarAlta(alta.id), false)
})

test("aceptar un enlace que aún no se ha rellenado no hace nada", async () => {
  const { id } = await altas.crearEnlace("", "Xexu")
  assert.equal(await altas.aceptarAlta(id, datosCliente(valores("Q2826000H", "Sin rellenar")), "Xexu"), null)
  assert.equal(await altas.borrarAlta(id), true)
})

test("purga: enlaces caducados y altas sin revisar de más de 30 días; lo demás se queda", async () => {
  await db.query("delete from altas_cliente")
  const caducado = await altas.crearEnlace("caducado", "Xexu", hace(8))
  const abierto = await altas.crearEnlace("abierto", "Xexu")
  const vieja = await altas.crearEnlace("vieja", "Xexu", hace(35))
  assert.equal(await altas.recibirAlta(vieja.token, valores(), hace(31)), true)
  const reciente = await altas.crearEnlace("reciente", "Xexu", hace(32))
  assert.equal(await altas.recibirAlta(reciente.token, valores(), hace(29)), true)

  assert.equal(await altas.contarRecibidas(), 2)
  assert.equal(await altas.purgarAltas(), 2)
  const quedan = (await altas.listarAltas()).map((a) => a.nota).sort()
  assert.deepEqual(quedan, ["abierto", "reciente"])
  assert.equal(await altas.estadoEnlace(caducado.token), "no-valido")
  assert.equal(await altas.estadoEnlace(abierto.token), "abierto")
  assert.equal(await altas.purgarAltas(), 0)
})

test("la base exige que lo enviado lleve datos (y al revés)", async () => {
  await assert.rejects(
    db.query(
      `insert into altas_cliente (huella, creado_por, caduca_en, enviado_en) values ($1, 'Xexu', now(), now())`,
      ["a".repeat(64)]
    )
  )
  await assert.rejects(
    db.query(`insert into altas_cliente (huella, creado_por, caduca_en) values ('no-es-una-huella', 'Xexu', now())`)
  )
})

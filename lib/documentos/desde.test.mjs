// Pruebas de «crear desde» (duplicar y contrato desde presupuesto), de las plantillas con contenido y
// del buscador de documentos, contra el esquema REAL (PGlite en memoria, todas las migraciones).
// Se ejecutan con `npm test` (node --test).
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import { leerCliente } from "../clientes/validacion.ts"

const docs = await import("./repo.ts")
const clausulas = await import("../clausulas/repo.ts")
const clientes = await import("../clientes/repo.ts")

const c = leerCliente(
  (campo) =>
    ({ tipo_persona: "sociedad", nombre_fiscal: "Casa Rural Ejemplo S.L.", nombre_comercial: "El Pinar", nif: "A28017895", actividad_economica: "on" })[campo] ?? ""
)
const clienteId = await clientes.crearCliente(c.cliente, "Xexu")
const pago = await clausulas.crearClausula({ codigo: "PAG-04", titulo: "Cobro", texto: "50 % y 50 %." }, "Xexu")

const hoy = { hoy: "2026-12-03", anio: 2026 }
let presupuestoId

test("un presupuesto con importes y datos", async () => {
  const r = await docs.crearDocumento(
    {
      clienteId, tipo: "presupuesto", servicio: "ruralprop", titulo: "Web con reservas", ...hoy,
      clausulas: [{ id: pago.id, codigo: "PAG-04", version: 1 }],
      inicial: {
        partidas: [{ concepto: "Alta", cantidad: 1, precioCent: 85000, periodicidad: "unico" }],
        variables: { plazo_pago_dias: "30" }, notas: "Nota.", ivaPct: 0,
      },
    },
    "Xexu"
  )
  assert.equal(r.ok, true)
  presupuestoId = r.id
  const v = await docs.obtenerVersion(r.id, 1)
  assert.equal(v.contenido.ivaPct, 0)
  assert.equal(v.contenido.partidas[0].precioCent, 85000)
  assert.equal(v.notaCambio, "Versión inicial")
})

test("no sale un contrato de un presupuesto que no está aceptado; sí un duplicado", async () => {
  assert.deepEqual(await docs.crearDesde(presupuestoId, "contrato", hoy, "Xexu"), { ok: false, error: "doc-origen" })
  const copia = await docs.crearDesde(presupuestoId, "presupuesto", hoy, "Jesús")
  assert.equal(copia.ok, true)
  const d = await docs.obtenerDocumento(copia.id)
  assert.equal(d.titulo, "Web con reservas (copia)")
  assert.equal(d.origenNumero, "P-2026-0001")
  assert.equal(d.estado, "borrador")
  const v = await docs.obtenerVersion(copia.id, 1)
  assert.equal(v.notaCambio, "Copia de P-2026-0001")
  assert.deepEqual(v.contenido.partidas, [{ concepto: "Alta", cantidad: 1, precioCent: 85000, periodicidad: "unico" }])
})

test("aceptado el presupuesto, el contrato nace de él con todo lo que llevaba", async () => {
  await docs.cambiarEstado(presupuestoId, "enviado", "Xexu", "2026-12-03").catch(() => null)
  // La cláusula está en borrador: no se puede enviar. Se valida y se envía.
  await clausulas.validarClausula(pago.id, { validadaPor: "Asesor", validadaEn: "2026-12-02" }, "Xexu")
  assert.equal((await docs.cambiarEstado(presupuestoId, "enviado", "Xexu", "2026-12-03")).ok, true)
  assert.equal((await docs.cambiarEstado(presupuestoId, "aceptado", "Xexu", "2026-12-04")).ok, true)

  const r = await docs.crearDesde(presupuestoId, "contrato", hoy, "Xexu")
  assert.equal(r.ok, true)
  const d = await docs.obtenerDocumento(r.id)
  assert.equal(d.tipo, "contrato")
  assert.equal(d.numero, "C-2026-0003")
  assert.equal(d.titulo, "Web con reservas")
  assert.equal(d.origenId, presupuestoId)
  const v = await docs.obtenerVersion(r.id, 1)
  assert.equal(v.notaCambio, "Desde P-2026-0001")
  assert.equal(v.contenido.notas, "Nota.")
  assert.deepEqual(v.contenido.variables, { plazo_pago_dias: "30" })
  // Un presupuesto no nace de un contrato.
  assert.deepEqual(await docs.crearDesde(r.id, "presupuesto", hoy, "Xexu"), { ok: false, error: "doc-origen" })
})

test("una plantilla guarda también importes, datos, notas e IVA", async () => {
  const r = await docs.guardarPlantilla({
    nombre: "RuralProp estándar", tipo: "contrato", servicio: "ruralprop", codigos: ["PAG-04"],
    contenido: { variables: { plazo_pago_dias: "30" }, partidas: [{ concepto: "Alta", cantidad: 1, precioCent: 77500, periodicidad: "unico" }], notas: "", ivaPct: 21 },
  })
  assert.equal(r.ok, true)
  const [p] = await docs.listarPlantillas()
  assert.deepEqual(p.codigos, ["PAG-04"])
  assert.equal(p.contenido.partidas[0].precioCent, 77500)
})

test("buscador: por número, título o cliente (sin tildes ni mayúsculas), y por estado o tipo", async () => {
  const todos = await docs.listarDocumentos()
  assert.equal(todos.length, 3)
  assert.equal((await docs.listarDocumentos({ texto: "p-2026-0001" })).length, 1)
  assert.equal((await docs.listarDocumentos({ texto: "copia" })).length, 1)
  assert.equal((await docs.listarDocumentos({ texto: "el pinar" })).length, 3) // nombre comercial
  assert.equal((await docs.listarDocumentos({ texto: "CASA RÚRAL" })).length, 3)
  assert.equal((await docs.listarDocumentos({ texto: "%" })).length, 0) // el comodín no cuela
  assert.equal((await docs.listarDocumentos({ estado: "aceptado" })).length, 1)
  assert.equal((await docs.listarDocumentos({ tipo: "contrato", servicio: "ruralprop" })).length, 1)
  assert.equal((await docs.listarDocumentos({ texto: "reservas", tipo: "presupuesto" })).length, 2)
})

test("un contrato desde un presupuesto sin cláusulas toma las del contrato de serie y cambia el título", async () => {
  const p = await docs.crearDocumento(
    {
      clienteId, tipo: "presupuesto", servicio: "ruralprop", titulo: "Presupuesto RuralProp", ...hoy, clausulas: [],
      inicial: { variables: { plazo_pago_dias: "15" }, partidas: [{ concepto: "Alta", cantidad: 1, precioCent: 85000, periodicidad: "unico" }] },
    },
    "Xexu"
  )
  assert.equal((await docs.cambiarEstado(p.id, "enviado", "Xexu", "2026-12-03")).ok, true)
  assert.equal((await docs.cambiarEstado(p.id, "aceptado", "Xexu", "2026-12-04")).ok, true)
  // En la biblioteca solo existe PAG-04 (validada) y un borrador de DECL-01: son los que se ofrecen.
  await clausulas.crearClausula({ codigo: "DECL-01", titulo: "Declaración", texto: "Actividad." }, "Jesús")
  const r = await docs.crearDesde(p.id, "contrato", hoy, "Xexu")
  assert.equal(r.ok, true)
  const d = await docs.obtenerDocumento(r.id)
  assert.equal(d.titulo, "Contrato RuralProp")
  const v = await docs.obtenerVersion(r.id, 1)
  assert.deepEqual(v.contenido.clausulas.map((x) => x.codigo), ["DECL-01", "PAG-04"])
  assert.equal(v.contenido.variables.plazo_pago_dias, "15") // lo del presupuesto manda
  assert.equal(v.contenido.variables.rondas_cambios, "dos (2)") // y lo demás, de la serie
})

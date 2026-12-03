// Pruebas del repositorio de documentos y archivos contra el esquema REAL (PGlite en memoria, migraciones
// 001-006). Se ejecutan con `npm test` (node --test). Comprueban las reglas que impone la base:
// solo se edita un borrador, no se envía con una cláusula sin validar, no se firma sin el PDF firmado…
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import { leerCliente } from "../clientes/validacion.ts"

const docs = await import("./repo.ts")
const clausulas = await import("../clausulas/repo.ts")
const clientes = await import("../clientes/repo.ts")
const archivos = await import("../archivos/repo.ts")
const { db } = await import("../db/pruebas/db-falsa.mjs")

// Preparación: un cliente, una cláusula validada y otra en borrador.
const c = leerCliente(
  (campo) => ({ tipo_persona: "sociedad", nombre_fiscal: "Clínica Ejemplo S.L.", nif: "A28017895", actividad_economica: "on" })[campo] ?? ""
)
const clienteId = await clientes.crearCliente(c.cliente, "Xexu")
const pago = await clausulas.crearClausula({ codigo: "PAG-02", titulo: "Pago", texto: "Pago en {{plazo_dias}} días." }, "Xexu")
await clausulas.validarClausula(pago.id, { validadaPor: "Asesor", validadaEn: "2026-11-24" }, "Xexu")
const borr = await clausulas.crearClausula({ codigo: "SOP-04", titulo: "Soporte", texto: "Texto." }, "Xexu")

const contenidoBase = (extra = {}) => ({
  titulo: "Contrato AutoClinic",
  clausulas: [{ id: pago.id, codigo: "PAG-02", version: 1 }],
  variables: { plazo_dias: "30" },
  partidas: [{ concepto: "Alta", cantidad: 1, precioCent: 95000, periodicidad: "unico" }],
  notas: "",
  ivaPct: 21,
  ...extra,
})

const nuevo = (extra = {}, por = "Xexu") =>
  docs.crearDocumento(
    { clienteId, tipo: "contrato", servicio: "autoclinic", titulo: "Contrato", clausulas: [], hoy: "2026-11-25", anio: 2026, ...extra },
    por
  )

let doc

test("crear un documento: número P-2026-0001, borrador, versión 1 y evento", async () => {
  const r = await nuevo({ tipo: "presupuesto", titulo: "Presupuesto AutoClinic" })
  assert.equal(r.ok, true)
  doc = await docs.obtenerDocumento(r.id)
  assert.equal(doc.numero, "P-2026-0001")
  assert.equal(doc.estado, "borrador")
  assert.equal(doc.versionActual, 1)
  assert.equal(doc.clienteNombre, "Clínica Ejemplo S.L.")
  assert.equal(doc.conservarHasta, "2026-12-25") // borrador: 30 días
  const v = await docs.obtenerVersion(doc.id, 1)
  assert.equal(v.hechoPor, "Xexu")
  assert.equal(v.contenido.titulo, "Presupuesto AutoClinic")
  assert.equal((await docs.listarEventos(doc.id))[0].evento, "creado")
})

test("la secuencia es común a todos los tipos: el siguiente es C-2026-0002", async () => {
  const r = await nuevo({}, "Jesús")
  assert.equal((await docs.obtenerDocumento(r.id)).numero, "C-2026-0002")
})

test("un cliente que no existe no tiene documentos", async () => {
  assert.deepEqual(await nuevo({ clienteId: "00000000-0000-0000-0000-000000000000" }), { ok: false, error: "cliente-no-encontrado" })
})

test("guardar crea la versión 2 y deja quién y por qué", async () => {
  const r = await docs.guardarVersion(doc.id, 1, contenidoBase(), "Añadida la cláusula de pago", "Jesús")
  assert.deepEqual({ ok: r.ok, creada: r.creada }, { ok: true, creada: true })
  const d = await docs.obtenerDocumento(doc.id)
  assert.equal(d.versionActual, 2)
  assert.equal(d.titulo, "Contrato AutoClinic")
  const vs = await docs.listarVersiones(doc.id)
  assert.equal(vs.length, 2)
  assert.equal(vs[0].hechoPor, "Jesús")
  assert.equal(vs[0].notaCambio, "Añadida la cláusula de pago")
  assert.equal(vs[1].numero, 1) // la anterior no se toca
})

test("guardar lo mismo (aunque jsonb reordene las claves) NO crea otra versión", async () => {
  const r = await docs.guardarVersion(doc.id, 2, contenidoBase(), "sin cambios", "Xexu")
  assert.deepEqual({ ok: r.ok, creada: r.creada }, { ok: true, creada: false })
  assert.equal((await docs.obtenerDocumento(doc.id)).versionActual, 2)
})

test("si otra persona guardó antes, no se pisa su trabajo", async () => {
  assert.deepEqual(await docs.guardarVersion(doc.id, 1, contenidoBase({ titulo: "Otro" }), "", "Xexu"), {
    ok: false,
    error: "doc-version-cambiada",
  })
  assert.equal((await docs.obtenerDocumento(doc.id)).versionActual, 2)
})

test("la IA queda anotada en la versión que usó su propuesta", async () => {
  await docs.guardarVersion(doc.id, 2, contenidoBase({ notas: "Notas propuestas" }), "con ayuda de IA", "Xexu", true)
  const [ultima, anterior] = await docs.listarVersiones(doc.id)
  assert.equal(ultima.asistidaIa, true)
  assert.equal(anterior.asistidaIa, false)
  // Se vuelve a la versión sin notas para el resto de pruebas.
  await docs.guardarVersion(doc.id, 3, contenidoBase(), "sin notas", "Xexu")
})

test("no se puede enviar con una cláusula sin validar (la base lo impide)", async () => {
  await docs.guardarVersion(
    doc.id,
    4,
    contenidoBase({ clausulas: [{ id: pago.id, codigo: "PAG-02", version: 1 }, { id: borr.id, codigo: "SOP-04", version: 1 }] }),
    "con una sin validar",
    "Xexu"
  )
  assert.deepEqual(await docs.cambiarEstado(doc.id, "enviado", "Xexu", "2026-11-25"), { ok: false, error: "doc-clausula-no-validada" })
  assert.equal((await docs.obtenerDocumento(doc.id)).estado, "borrador")
})

test("con todas validadas se envía: fechas, validez de 30 días y conservación 12 meses", async () => {
  await docs.guardarVersion(doc.id, 5, contenidoBase({ titulo: "Presupuesto final" }), "quitada la sin validar", "Xexu")
  assert.equal((await docs.cambiarEstado(doc.id, "enviado", "Jesús", "2026-11-25")).ok, true)
  const d = await docs.obtenerDocumento(doc.id)
  assert.equal(d.estado, "enviado")
  assert.ok(d.enviadoEn instanceof Date)
  assert.equal(d.validoHasta, "2026-12-25")
  assert.equal(d.conservarHasta, "2027-11-25")
  const ev = await docs.listarEventos(doc.id)
  assert.equal(ev[0].evento, "enviado")
  assert.equal(ev[0].hechoPor, "Jesús")
})

test("lo enviado ya no se edita", async () => {
  assert.deepEqual(await docs.guardarVersion(doc.id, 6, contenidoBase({ titulo: "Cambio tarde" }), "", "Xexu"), {
    ok: false,
    error: "doc-no-editable",
  })
})

test("aceptado: 6 años de conservación, y anular después no acorta el plazo", async () => {
  assert.equal((await docs.cambiarEstado(doc.id, "aceptado", "Xexu", "2026-12-01")).ok, true)
  const d = await docs.obtenerDocumento(doc.id)
  assert.equal(d.conservarHasta, "2032-12-01")
  assert.ok(d.aceptadoEn instanceof Date)
  await docs.cambiarEstado(doc.id, "anulado", "Xexu", "2026-12-02")
  assert.equal((await docs.obtenerDocumento(doc.id)).conservarHasta, "2032-12-01")
})

test("transiciones no permitidas: un presupuesto no se firma y lo anulado no vuelve", async () => {
  assert.deepEqual(await docs.cambiarEstado(doc.id, "firmado", "Xexu", "2026-12-03"), { ok: false, error: "doc-transicion" })
  assert.deepEqual(await docs.cambiarEstado(doc.id, "enviado", "Xexu", "2026-12-03"), { ok: false, error: "doc-transicion" })
})

test("un contrato se firma (no se acepta) y solo con el PDF firmado archivado", async () => {
  const r = await nuevo({ servicio: "ruralprop", titulo: "Contrato RuralProp", clausulas: [{ id: pago.id, codigo: "PAG-02", version: 1 }] })
  assert.equal((await docs.cambiarEstado(r.id, "enviado", "Xexu", "2026-11-25")).ok, true)
  assert.deepEqual(await docs.cambiarEstado(r.id, "aceptado", "Xexu", "2026-11-26"), { ok: false, error: "doc-transicion" })
  assert.deepEqual(await docs.cambiarEstado(r.id, "firmado", "Xexu", "2026-11-26"), { ok: false, error: "doc-falta-firmado" })
  const pdf = new TextEncoder().encode("%PDF-1.7 firmado")
  await archivos.guardarArchivo(
    { clienteId, documentoId: r.id, tipo: "pdf_firmado", nombre: "firmado.pdf", mime: "application/pdf", contenido: pdf },
    "Xexu"
  )
  assert.equal((await docs.cambiarEstado(r.id, "firmado", "Xexu", "2026-11-26")).ok, true)
  const d = await docs.obtenerDocumento(r.id)
  assert.equal(d.estado, "firmado")
  assert.equal(d.conservarHasta, "2032-11-26")
  assert.equal(d.validoHasta, null) // solo los presupuestos caducan
})

test("archivos: se guardan con huella, no se duplican y se descargan intactos", async () => {
  const contenido = new TextEncoder().encode("%PDF-1.7 contenido de prueba")
  const a = await archivos.guardarArchivo(
    { clienteId, documentoId: doc.id, tipo: "pdf_generado", nombre: "doc.pdf", mime: "application/pdf", contenido },
    "Jesús"
  )
  assert.equal(a.nuevo, true)
  const b = await archivos.guardarArchivo(
    { clienteId, documentoId: doc.id, tipo: "pdf_generado", nombre: "doc-otra-vez.pdf", mime: "application/pdf", contenido },
    "Xexu"
  )
  assert.deepEqual(b, { id: a.id, nuevo: false })
  const completo = await archivos.obtenerArchivo(a.id)
  assert.equal(completo.huella.length, 64)
  assert.equal(completo.huella, archivos.huellaDe(contenido))
  assert.equal(completo.bytes, contenido.byteLength)
  assert.deepEqual(new Uint8Array(completo.datos), contenido)
  assert.equal(completo.subidoPor, "Jesús")
  assert.equal((await archivos.listarArchivosDocumento(doc.id)).length, 1)
  assert.ok((await archivos.listarArchivosCliente(clienteId)).length >= 2)
  assert.equal("datos" in (await archivos.listarArchivosDocumento(doc.id))[0], false) // las listas no arrastran el contenido
})

test("archivos: la base rechaza lo vacío y los tipos inventados", async () => {
  await assert.rejects(() =>
    db.query(`insert into archivos (cliente_id, tipo, nombre, bytes, huella, datos, subido_por) values ($1,'otro','x',0,repeat('a',64),'\\x00','Xexu')`, [clienteId])
  )
  await assert.rejects(() =>
    db.query(`insert into archivos (cliente_id, tipo, nombre, bytes, huella, datos, subido_por) values ($1,'virus','x',1,repeat('a',64),'\\x00','Xexu')`, [clienteId])
  )
})

test("listar por cliente, y plantillas con nombre único", async () => {
  assert.equal((await docs.listarDocumentos({ clienteId })).length, 3)
  const p = await docs.guardarPlantilla({ nombre: "Contrato AutoClinic estándar", tipo: "contrato", servicio: "autoclinic", codigos: ["PAG-02", "RESP-01"] })
  assert.equal(p.ok, true)
  assert.deepEqual(
    await docs.guardarPlantilla({ nombre: "Contrato AutoClinic estándar", tipo: "contrato", servicio: "autoclinic", codigos: [] }),
    { ok: false, error: "plantilla-repetida" }
  )
  assert.deepEqual((await docs.listarPlantillas())[0].codigos, ["PAG-02", "RESP-01"])
})

test("la base impide autores que no sean Xexu o Jesús", async () => {
  await assert.rejects(() => nuevo({}, "Otro"))
})

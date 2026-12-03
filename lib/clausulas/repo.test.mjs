// Pruebas del repositorio de cláusulas contra el esquema REAL (PGlite en memoria, migraciones 001-006).
// Se ejecutan con `npm test` (node --test).
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"

const repo = await import("./repo.ts")
const { db } = await import("../db/pruebas/db-falsa.mjs")

let v1
let v2

test("crear una cláusula: versión 1 en borrador, con su evento", async () => {
  const r = await repo.crearClausula({ codigo: "RESP-01", titulo: "Responsabilidad", texto: "Tope de {{meses}} meses." }, "Xexu")
  assert.equal(r.ok, true)
  v1 = r.id
  const c = await repo.obtenerClausula(v1)
  assert.equal(c.version, 1)
  assert.equal(c.estado, "borrador")
  assert.equal(c.validadaEn, null)
  const ev = await repo.eventosDe("RESP-01")
  assert.equal(ev.length, 1)
  assert.equal(ev[0].evento, "creada")
})

test("un código repetido no se crea", async () => {
  const r = await repo.crearClausula({ codigo: "RESP-01", titulo: "Otra", texto: "x" }, "Jesús")
  assert.deepEqual(r, { ok: false, error: "clausula-codigo-repetido" })
})

test("un borrador se edita y se anota qué cambió (sin guardar el texto)", async () => {
  const r = await repo.guardarBorrador(v1, { titulo: "Responsabilidad y límites", texto: "Tope de {{meses}} meses de cuota." }, "Jesús")
  assert.equal(r.ok, true)
  const ev = await repo.eventosDe("RESP-01")
  assert.equal(ev[0].evento, "editada")
  assert.equal(ev[0].detalle, "título, texto")
  assert.equal(ev[0].hechoPor, "Jesús")
  await repo.guardarBorrador(v1, { titulo: "Responsabilidad y límites", texto: "Tope de {{meses}} meses de cuota." }, "Xexu")
  assert.equal((await repo.eventosDe("RESP-01")).length, 2) // sin cambios: no se anota nada
})

test("no se valida una cláusula sin texto", async () => {
  const r = await repo.crearClausula({ codigo: "VAC-01", titulo: "Vacía", texto: "" }, "Xexu")
  const v = await repo.validarClausula(r.id, { validadaPor: "Asesor", validadaEn: "2026-11-25" }, "Xexu")
  assert.deepEqual(v, { ok: false, error: "clausula-sin-texto" })
})

test("validar deja el asesor, la fecha y el autor", async () => {
  const r = await repo.validarClausula(v1, { validadaPor: "Gestoría Ejemplo", validadaEn: "2026-11-24" }, "Xexu")
  assert.equal(r.ok, true)
  const c = await repo.obtenerClausula(v1)
  assert.equal(c.estado, "validada")
  assert.equal(c.validadaPor, "Gestoría Ejemplo")
  assert.equal(c.validadaEn, "2026-11-24")
  assert.equal((await repo.eventosDe("RESP-01"))[0].evento, "validada")
})

test("una validada NO se edita ni se vuelve a validar", async () => {
  assert.deepEqual(await repo.guardarBorrador(v1, { titulo: "x", texto: "y" }, "Xexu"), { ok: false, error: "clausula-no-editable" })
  assert.deepEqual(await repo.validarClausula(v1, { validadaPor: "A", validadaEn: "2026-11-25" }, "Xexu"), { ok: false, error: "clausula-no-editable" })
})

test("la base impide validar sin asesor ni fecha, aunque se salte el repositorio", async () => {
  await assert.rejects(() => db.query(`update clausulas set estado = 'validada' where codigo = 'VAC-01'`))
})

test("nueva versión: copia el texto como borrador 2, y pedirla otra vez devuelve la misma", async () => {
  const r = await repo.nuevaVersion(v1, "Jesús")
  assert.equal(r.ok, true)
  v2 = r.id
  const c = await repo.obtenerClausula(v2)
  assert.equal(c.version, 2)
  assert.equal(c.estado, "borrador")
  assert.equal(c.texto, "Tope de {{meses}} meses de cuota.")
  assert.equal((await repo.nuevaVersion(v1, "Xexu")).id, v2)
  assert.equal((await repo.versionesDe("RESP-01")).length, 2)
})

test("la vigente sigue siendo la 1 mientras la 2 sea borrador", async () => {
  const vig = (await repo.vigentes()).filter((c) => c.codigo === "RESP-01")
  assert.equal(vig.length, 1)
  assert.equal(vig[0].version, 1)
})

test("al validar la 2, la vigente pasa a ser la 2 y la 1 se conserva", async () => {
  await repo.guardarBorrador(v2, { titulo: "Responsabilidad", texto: "Tope de 12 meses de lo pagado." }, "Xexu")
  assert.equal((await repo.validarClausula(v2, { validadaPor: "Gestoría Ejemplo", validadaEn: "2026-11-25" }, "Xexu")).ok, true)
  assert.equal((await repo.vigentes()).filter((c) => c.codigo === "RESP-01")[0].version, 2)
  assert.equal((await repo.obtenerClausula(v1)).texto, "Tope de {{meses}} meses de cuota.")
})

test("retirar: solo una validada, y deja de ser vigente", async () => {
  const borrador = await repo.crearClausula({ codigo: "PAG-01", titulo: "Pago", texto: "x" }, "Xexu")
  assert.deepEqual(await repo.retirarClausula(borrador.id, "Xexu"), { ok: false, error: "clausula-no-editable" })
  assert.equal((await repo.retirarClausula(v2, "Jesús")).ok, true)
  // Con la 2 retirada, la vigente vuelve a ser la última validada que quede: la 1.
  assert.equal((await repo.vigentes()).filter((c) => c.codigo === "RESP-01")[0]?.version, 1)
})

test("operar sobre una cláusula que no existe", async () => {
  const nada = "00000000-0000-0000-0000-000000000000"
  assert.deepEqual(await repo.guardarBorrador(nada, { titulo: "x", texto: "y" }, "Xexu"), { ok: false, error: "clausula-no-encontrada" })
  assert.deepEqual(await repo.nuevaVersion(nada, "Xexu"), { ok: false, error: "clausula-no-encontrada" })
})

test("solo hay un borrador por código (la base lo impone)", async () => {
  await repo.crearClausula({ codigo: "DAT-01", titulo: "Datos", texto: "x" }, "Xexu")
  await assert.rejects(() => db.query(`insert into clausulas (codigo, version, titulo) values ('DAT-01', 2, 'otra')`))
})

test("obtener varias por id, sin importar su estado", async () => {
  const dos = await repo.obtenerClausulasPorIds([v1, v2])
  assert.equal(dos.length, 2)
  assert.deepEqual(await repo.obtenerClausulasPorIds([]), [])
})

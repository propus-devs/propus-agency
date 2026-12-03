// Pruebas de la importación en bloque y de lo que se ofrece en el editor, contra el esquema REAL
// (PGlite en memoria, todas las migraciones). Se ejecutan con `npm test` (node --test).
import "../db/pruebas/registrar.mjs"
import test from "node:test"
import assert from "node:assert/strict"

const repo = await import("./repo.ts")

test("importar: crea borradores nuevos y anota que vienen de una importación", async () => {
  const r = await repo.importarBorradores(
    [
      { codigo: "RESP-01", titulo: "Tope", texto: "Doce meses." },
      { codigo: "PAG-01", titulo: "Pago", texto: "Por transferencia." },
    ],
    "Xexu"
  )
  assert.deepEqual(r, { creadas: ["RESP-01", "PAG-01"], actualizadas: [], nuevasVersiones: [], sinCambios: [] })
  const v = await repo.versionesDe("RESP-01")
  assert.equal(v.length, 1)
  assert.equal(v[0].estado, "borrador")
  assert.equal((await repo.eventosDe("RESP-01"))[0].detalle, "versión 1 (importada)")
})

test("importar otra vez: lo igual no cambia, el borrador se actualiza y lo validado no se toca", async () => {
  const pago = (await repo.versionesDe("PAG-01"))[0]
  await repo.validarClausula(pago.id, { validadaPor: "Asesor", validadaEn: "2026-12-01" }, "Jesús")

  const r = await repo.importarBorradores(
    [
      { codigo: "RESP-01", titulo: "Tope", texto: "Doce meses de lo pagado." }, // borrador → se actualiza
      { codigo: "PAG-01", titulo: "Pago", texto: "Por transferencia." }, // igual que la validada → nada
      { codigo: "LEY-01", titulo: "Ley", texto: "Ley española." }, // nueva
    ],
    "Xexu"
  )
  assert.deepEqual(r, { creadas: ["LEY-01"], actualizadas: ["RESP-01"], nuevasVersiones: [], sinCambios: ["PAG-01"] })

  const r2 = await repo.importarBorradores([{ codigo: "PAG-01", titulo: "Pago", texto: "Por transferencia o tarjeta." }], "Xexu")
  assert.deepEqual(r2.nuevasVersiones, ["PAG-01"])
  const versiones = await repo.versionesDe("PAG-01")
  assert.deepEqual(versiones.map((v) => [v.version, v.estado]), [[2, "borrador"], [1, "validada"]])
  assert.equal(versiones[1].texto, "Por transferencia.") // la validada sigue igual
})

test("ofrecibles: de cada código, la validada; si no hay validada, su borrador; nunca dos del mismo código", async () => {
  const lista = await repo.ofrecibles()
  const por = Object.fromEntries(lista.map((c) => [c.codigo, `${c.version}-${c.estado}`]))
  assert.deepEqual(por, { "LEY-01": "1-borrador", "PAG-01": "1-validada", "RESP-01": "1-borrador" })
  // Las «vigentes» siguen siendo solo las validadas.
  assert.deepEqual((await repo.vigentes()).map((c) => c.codigo), ["PAG-01"])
})

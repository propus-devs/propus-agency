// Pruebas de las cabeceras al servir ficheros. Se ejecutan con `npm test` (node --test).
// Nacen de un fallo real: un `Content-Security-Policy: sandbox` en un PDF hace que el visor de
// Chrome lo bloquee («contenido bloqueado»), y una prueba que solo mira los bytes no lo ve.
import test from "node:test"
import assert from "node:assert/strict"
import { respuestaDeArchivo } from "./descarga.ts"

const bytes = new TextEncoder().encode("%PDF-1.7 prueba")

test("un PDF se sirve sin Content-Security-Policy, para que el visor de Chrome lo abra", () => {
  const r = respuestaDeArchivo(bytes, "C-2026-0001-v1.pdf", "application/pdf", "inline")
  assert.equal(r.headers.get("content-security-policy"), null)
  assert.equal(r.headers.get("content-type"), "application/pdf")
  assert.match(r.headers.get("content-disposition"), /^inline;/)
  assert.equal(r.headers.get("x-content-type-options"), "nosniff")
  assert.equal(r.headers.get("cache-control"), "private, no-store")
})

test("una imagen sí lleva la política restrictiva y se descarga", () => {
  const r = respuestaDeArchivo(bytes, "foto.png", "image/png", "attachment")
  assert.match(r.headers.get("content-security-policy"), /sandbox/)
  assert.match(r.headers.get("content-disposition"), /^attachment;/)
})

test("el nombre con tildes viaja bien en la cabecera", () => {
  const r = respuestaDeArchivo(bytes, "Contrato Clínica.pdf", "application/pdf", "inline")
  const cabecera = r.headers.get("content-disposition")
  assert.match(cabecera, /filename="Contrato Cl_nica\.pdf"/)
  assert.match(cabecera, /filename\*=UTF-8''Contrato%20Cl%C3%ADnica\.pdf/)
})

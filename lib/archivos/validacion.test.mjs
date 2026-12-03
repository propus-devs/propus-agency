// Pruebas de la validación de archivos. Se ejecutan con `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import { MAX_BYTES, detectarMime, esTipoSubida, limpiarNombre, validarArchivo } from "./validacion.ts"

const PDF = new TextEncoder().encode("%PDF-1.7\n...")
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])

test("el tipo se detecta por los bytes, no por el nombre", () => {
  assert.equal(detectarMime(PDF), "application/pdf")
  assert.equal(detectarMime(PNG), "image/png")
  assert.equal(detectarMime(JPG), "image/jpeg")
  assert.equal(detectarMime(new TextEncoder().encode("<html><script>alert(1)</script>")), null)
  assert.equal(detectarMime(new TextEncoder().encode("MZ\x90\x00 ejecutable")), null)
  assert.equal(detectarMime(new Uint8Array()), null)
})

test("nombres: sin rutas ni caracteres peligrosos y con la extensión real", () => {
  assert.equal(limpiarNombre("contrato firmado.pdf", "application/pdf"), "contrato firmado.pdf")
  assert.equal(limpiarNombre("../../etc/passwd", "application/pdf"), "passwd.pdf")
  assert.equal(limpiarNombre("C:\\Users\\x\\factura<1>.pdf", "application/pdf"), "factura1.pdf")
  // Un PDF que se llama «foto.png»: manda el tipo real, no la extensión que traía.
  assert.equal(limpiarNombre("foto.png", "application/pdf"), "foto.pdf")
  assert.equal(limpiarNombre("doc.PDF", "application/pdf"), "doc.pdf")
  assert.equal(limpiarNombre("", "image/jpeg"), "archivo.jpg")
  assert.equal(limpiarNombre("...", "image/png"), "archivo.png")
  assert.equal(limpiarNombre("a\u0000b\nc.pdf", "application/pdf"), "abc.pdf")
  assert.ok(limpiarNombre("x".repeat(500) + ".pdf", "application/pdf").length <= 104)
})

test("validar: vacío, demasiado grande o de otro tipo se rechaza", () => {
  assert.deepEqual(validarArchivo("a.pdf", new Uint8Array()), { ok: false, error: "archivo-vacio" })
  assert.deepEqual(validarArchivo("a.pdf", new Uint8Array(MAX_BYTES + 1)), { ok: false, error: "archivo-grande" })
  assert.deepEqual(validarArchivo("a.pdf", new TextEncoder().encode("hola")), { ok: false, error: "archivo-tipo" })
  const ok = validarArchivo("Contrato.PDF", PDF)
  assert.equal(ok.ok, true)
  assert.equal(ok.mime, "application/pdf")
  assert.equal(ok.nombre, "Contrato.pdf")
})

test("se sube a mano el firmado, las facturas y otros; el generado no", () => {
  assert.ok(esTipoSubida("pdf_firmado"))
  assert.ok(esTipoSubida("factura"))
  assert.ok(esTipoSubida("otro"))
  assert.equal(esTipoSubida("pdf_generado"), false)
  assert.equal(esTipoSubida("x"), false)
})

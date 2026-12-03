// Pruebas de la lectura de paquetes de cláusulas. Se ejecutan con `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import { leerPaquete } from "./importar.ts"

const valla = "```"

test("lee código, título y texto de cada bloque, e ignora notas y tablas", () => {
  const md = [
    "# Paquete de prueba",
    "",
    "| Bloque | Cláusulas |",
    "|---|---|",
    "",
    "## 2. Cláusulas generales",
    "",
    "### RESP-01 · Tope de responsabilidad",
    valla,
    "Primer párrafo con {{tope_meses}}.",
    "",
    "Segundo párrafo.",
    valla,
    "*Notas:* esto no se importa.",
    "",
    "### GAR-01 · Garantía de 30 días *(nueva; decidida el 25-nov)*",
    "*Valores por defecto: no se importan.*",
    valla,
    "Texto de la garantía.",
    valla,
    "",
    "### rp-03 — Entrega",
    valla,
    "Entrega.",
    valla,
  ].join("\n")
  const r = leerPaquete(md)
  assert.deepEqual(r.errores, [])
  assert.deepEqual(r.clausulas, [
    { codigo: "RESP-01", titulo: "Tope de responsabilidad", texto: "Primer párrafo con {{tope_meses}}.\n\nSegundo párrafo." },
    { codigo: "GAR-01", titulo: "Garantía de 30 días", texto: "Texto de la garantía." },
    { codigo: "RP-03", titulo: "Entrega", texto: "Entrega." },
  ])
})

test("un bloque de código que no va debajo de una cláusula se ignora", () => {
  const r = leerPaquete(["## Ejemplo", valla, "npm test", valla, "### PAG-01 · Pago", valla, "Se paga.", valla].join("\n"))
  assert.deepEqual(r.errores, [])
  assert.deepEqual(r.clausulas.map((c) => c.codigo), ["PAG-01"])
})

test("avisa de lo que no puede importar, sin parar el resto", () => {
  const md = [
    "### PAG-01 · Pago sin texto",
    "Sólo una nota, sin bloque.",
    "### PAG-02 · Plazo",
    valla,
    "Mal: {plazo} y {{Plazo}}.",
    valla,
    "### PAG-03 · Repetida",
    valla,
    "Una.",
    valla,
    "### PAG-03 · Repetida otra vez",
    valla,
    "Dos.",
    valla,
    "### PAGOSX-01 · Código largo",
    valla,
    "x",
    valla,
    "### FIR-01 · Vacía",
    valla,
    valla,
  ].join("\n")
  const r = leerPaquete(md)
  assert.deepEqual(r.clausulas.map((c) => c.codigo), ["PAG-03"])
  assert.deepEqual(r.errores, [
    { codigo: "PAG-01", motivo: "sin-texto" },
    { codigo: "PAG-02", motivo: "variable" },
    { codigo: "PAG-03", motivo: "repetido" },
    { codigo: "PAGOSX-01", motivo: "codigo" },
    { codigo: "FIR-01", motivo: "sin-texto" },
  ])
})

test("la última cláusula sin bloque también se avisa", () => {
  const r = leerPaquete("### LEY-01 · Ley aplicable\nsin bloque")
  assert.deepEqual(r.errores, [{ codigo: "LEY-01", motivo: "sin-texto" }])
})

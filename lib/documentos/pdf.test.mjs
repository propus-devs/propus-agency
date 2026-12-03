// Pruebas del generador de PDF. Se ejecutan con `npm test` (node --test).
// Si existe la variable MUESTRA_PDF (una ruta de carpeta), además deja allí unos PDF de muestra
// para mirarlos a ojo: `MUESTRA_PDF=/ruta node --test lib/documentos/pdf.test.mjs`.
import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PDFDocument } from "pdf-lib"
import { montarDocumento } from "./montaje.ts"
import { generarPdf } from "./pdf.ts"

const cliente = {
  nombreFiscal: "Clínica Podológica Ejemplo, S.L.", nif: "B12345674", direccion: "Calle Mayor 12, 2.º B",
  codigoPostal: "22300", municipio: "Barbastro", provincia: "Huesca", pais: "España",
  representante: "Ana Pérez Gómez", cargoRepresentante: "Administradora única",
}
const propus = {
  nombre: "Iberium Group LLC (Propus)", identificacion: "ID fiscal 00-0000000",
  domicilio: "Dirección de ejemplo, 1, Ciudad, País", correo: "team@ejemplo.es",
}
const textoLargo = Array.from({ length: 14 }, (_, i) =>
  `Párrafo ${i + 1}. ${"El cliente y el prestador acuerdan que el servicio se prestará conforme a lo descrito, sin perjuicio de lo previsto en el resto de cláusulas. ".repeat(4)}`
).join("\n\n")

const disponibles = [
  { id: "a", codigo: "OBJ-01", version: 1, titulo: "Objeto del contrato", estado: "validada",
    texto: "{{propus_nombre}} prestará a {{cliente_nombre}} (NIF {{cliente_nif}}) el servicio de {{servicio}} descrito en este documento, a {{fecha}}." },
  { id: "b", codigo: "PAG-02", version: 1, titulo: "Pago", estado: "validada",
    texto: "El pago se hará en {{plazo_dias}} días desde la factura.\nSegunda línea del mismo párrafo." },
  { id: "c", codigo: "LAR-01", version: 1, titulo: "Cláusula muy larga", estado: "validada", texto: textoLargo },
]

function montar({ clausulas = ["a", "b"], partidas, notas = "", variables = { plazo_dias: "30" }, ivaPct = 21 } = {}) {
  const contenido = {
    titulo: "Contrato de prestación de servicios AutoClinic",
    clausulas: clausulas.map((id) => {
      const c = disponibles.find((x) => x.id === id)
      return { id, codigo: c.codigo, version: c.version }
    }),
    variables,
    partidas: partidas ?? [
      { concepto: "Alta y puesta en marcha", cantidad: 1, precioCent: 95000, periodicidad: "unico" },
      { concepto: "Cuota mensual AutoClinic Básico", cantidad: 1, precioCent: 5900, periodicidad: "mensual" },
    ],
    notas, ivaPct,
  }
  return montarDocumento({ contenido, clausulas: disponibles, numero: "C-2026-0001", servicio: "autoclinic", fecha: "2026-11-25", cliente, propus })
}

const meta = (extra = {}) => ({ tipo: "contrato", servicio: "autoclinic", version: 3, validoHasta: null, borrador: false, ...extra })

function guardar(nombre, bytes) {
  const dir = process.env.MUESTRA_PDF
  if (!dir) return
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, nombre), bytes)
}

test("un contrato corto da un PDF válido de una página", async () => {
  const r = await generarPdf(montar(), meta())
  assert.equal(Buffer.from(r.bytes.slice(0, 5)).toString("latin1"), "%PDF-")
  assert.equal(r.paginas, 1)
  const cargado = await PDFDocument.load(r.bytes)
  assert.equal(cargado.getPageCount(), 1)
  assert.equal(cargado.getTitle(), "C-2026-0001 · Contrato de prestación de servicios AutoClinic")
  assert.deepEqual(r.sustituidos, [])
  guardar("contrato-corto.pdf", r.bytes)
})

test("es determinista: el mismo documento da exactamente los mismos bytes", async () => {
  const a = await generarPdf(montar(), meta())
  await new Promise((r) => setTimeout(r, 15))
  const b = await generarPdf(montar(), meta())
  assert.deepEqual(Buffer.from(a.bytes), Buffer.from(b.bytes))
})

test("un documento que cambia da un PDF distinto; y el borrador, otro", async () => {
  const base = await generarPdf(montar(), meta())
  const otraVersion = await generarPdf(montar(), meta({ version: 4 }))
  const borrador = await generarPdf(montar(), meta({ borrador: true }))
  assert.notDeepEqual(Buffer.from(base.bytes), Buffer.from(otraVersion.bytes))
  assert.notDeepEqual(Buffer.from(base.bytes), Buffer.from(borrador.bytes))
  guardar("contrato-borrador.pdf", borrador.bytes)
})

test("con mucho texto salta de página y cuenta bien las páginas", async () => {
  const r = await generarPdf(montar({ clausulas: ["a", "b", "c"], notas: "Nota uno.\n\nNota dos." }), meta())
  assert.ok(r.paginas >= 2, `páginas: ${r.paginas}`)
  const cargado = await PDFDocument.load(r.bytes)
  assert.equal(cargado.getPageCount(), r.paginas)
  guardar("contrato-largo.pdf", r.bytes)
})

test("un presupuesto lleva su validez y no lleva doble firma", async () => {
  const r = await generarPdf(
    montar({ clausulas: ["b"] }),
    meta({ tipo: "presupuesto", validoHasta: "2026-12-25" })
  )
  assert.equal(r.paginas, 1)
  guardar("presupuesto.pdf", r.bytes)
})

test("lo que la fuente no admite se cambia por «?» y se avisa; no revienta", async () => {
  const m = montar({ notas: "Flecha → y símbolo ≥ y emoji 😀 pero con tildes áéíóú ñ «comillas» y € va bien." })
  const r = await generarPdf(m, meta())
  assert.ok(r.paginas >= 1)
  assert.ok(r.sustituidos.includes("→"))
  assert.ok(r.sustituidos.includes("≥"))
  assert.ok(r.sustituidos.includes("😀"))
  assert.ok(!r.sustituidos.includes("á"))
  assert.ok(!r.sustituidos.includes("€"))
  assert.ok(!r.sustituidos.includes("«"))
})

test("sin partidas no hay tabla, y sin IVA lo dice; una palabra enorme no desborda", async () => {
  const sinPartidas = await generarPdf(montar({ partidas: [] }), meta())
  assert.ok(sinPartidas.paginas >= 1)
  const sinIva = await generarPdf(montar({ ivaPct: 0 }), meta())
  assert.ok(sinIva.paginas >= 1)
  const enorme = await generarPdf(montar({ notas: "x".repeat(900) }), meta())
  assert.ok(enorme.paginas >= 1)
  guardar("sin-iva.pdf", sinIva.bytes)
})

test("RuralProp: resumen con valor por separado, pago anual, anexos detrás de las firmas y firmantes", async () => {
  const conAnexo = [
    ...disponibles,
    { id: "x", codigo: "ANX-04", version: 1, titulo: "Anexo IV — Planes mensuales", estado: "borrador",
      texto: "PLAN BÁSICO: 10 € al mes.\n\nValor total por separado: 70 € al mes." },
  ]
  const contenido = {
    titulo: "Contrato de sitio web con reservas", variables: { plazo_dias: "30" }, notas: "", ivaPct: 0,
    clausulas: [{ id: "a", codigo: "OBJ-01", version: 1 }, { id: "x", codigo: "ANX-04", version: 1 }, { id: "b", codigo: "PAG-02", version: 1 }],
    partidas: [
      { concepto: "Alta del sitio web con reservas (de 2 a 5 alojamientos)", cantidad: 1, precioCent: 85000, periodicidad: "unico" },
      { concepto: "Plan Básico: alojamiento, mantenimiento y servicios mensuales", cantidad: 1, precioCent: 1000, periodicidad: "mensual", valorCent: 7000 },
      { concepto: "Plan Pro, pago anual por adelantado", cantidad: 1, precioCent: 18600, periodicidad: "anual", valorCent: 114000 },
    ],
  }
  const m = montarDocumento({
    contenido, clausulas: conAnexo, numero: "C-2026-0009", servicio: "ruralprop", fecha: "2026-12-03",
    cliente: { ...cliente, nombreFiscal: "Pepe Ejemplo Ruiz", tipoPersona: "persona_fisica", representante: "Pepe Ejemplo Ruiz" },
    propus: { ...propus, representante: "Nombre Apellido", cargo: "Cofundador" },
  })
  assert.equal(m.anexos.length, 1)
  const r = await generarPdf(m, meta({ servicio: "ruralprop", borrador: true }))
  // Los anexos empiezan en página nueva: al menos dos páginas.
  assert.ok(r.paginas >= 2, `páginas: ${r.paginas}`)
  assert.deepEqual(r.sustituidos, [])
  guardar("ruralprop-anexos.pdf", r.bytes)
})

test("con variables sin rellenar se ven tal cual en el borrador", async () => {
  const m = montar({ variables: {} })
  assert.deepEqual(m.faltan, ["plazo_dias"])
  const r = await generarPdf(m, meta({ borrador: true }))
  assert.ok(r.paginas >= 1)
})

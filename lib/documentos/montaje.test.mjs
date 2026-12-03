// Pruebas del montaje de documentos. Se ejecutan con `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import {
  aParrafos,
  domicilioEnUnaLinea,
  fechaEnLetras,
  leerContenido,
  montarDocumento,
  problemasParaEmitir,
  valoresDeContenido,
} from "./montaje.ts"

const disponibles = [
  { id: "id-pago", codigo: "PAG-02", version: 1, titulo: "Pago", estado: "validada",
    texto: "{{cliente_nombre}} pagará a {{propus_nombre}} en {{plazo_dias}} días.\n\nSegundo párrafo." },
  { id: "id-resp", codigo: "RESP-01", version: 2, titulo: "Responsabilidad", estado: "validada",
    texto: "Tope de {{tope_meses}} meses." },
  { id: "id-borr", codigo: "SOP-04", version: 1, titulo: "Soporte", estado: "borrador", texto: "Texto a medias." },
]

const cliente = {
  nombreFiscal: "Clínica Ejemplo S.L.", nif: "A28017895", direccion: "Calle Mayor 1", codigoPostal: "22300",
  municipio: "Barbastro", provincia: "Huesca", pais: "España", representante: "Ana Pérez", cargoRepresentante: "Administradora",
}
const propus = { nombre: "Iberium Group LLC", identificacion: "ID-123", domicilio: "Calle Falsa 1", correo: "team@ejemplo.es" }

const de = (obj) => (campo) => (obj[campo] ?? "").toString().trim()

test("leer el editor: título, IVA, cláusulas en orden y variables de los textos elegidos", () => {
  const r = leerContenido(
    de({
      titulo: "Contrato AutoClinic",
      iva: "21",
      "clausula_id-pago": "on", "orden_id-pago": "2",
      "clausula_id-resp": "on", "orden_id-resp": "1",
      var_plazo_dias: "30", var_tope_meses: "12",
      var_ajena: "no debe colarse",
    }),
    disponibles
  )
  assert.equal(r.ok, true)
  assert.deepEqual(r.contenido.clausulas.map((c) => c.codigo), ["RESP-01", "PAG-02"])
  // Solo las variables que piden los textos elegidos; las automáticas no se guardan.
  assert.deepEqual(r.contenido.variables, { plazo_dias: "30", tope_meses: "12" })
  assert.equal(r.contenido.ivaPct, 21)
})

test("leer el editor: una cláusula que no se ofrece no se puede colar", () => {
  const r = leerContenido(de({ titulo: "X", "clausula_id-inventada": "on" }), disponibles)
  assert.equal(r.ok, true)
  assert.deepEqual(r.contenido.clausulas, [])
})

test("leer el editor: las partidas, con importes a la española", () => {
  const r = leerContenido(
    de({
      titulo: "Presupuesto",
      p0_concepto: "Alta y puesta en marcha", p0_cantidad: "1", p0_precio: "950,00", p0_periodicidad: "unico",
      p1_concepto: "Mantenimiento", p1_precio: "15", p1_periodicidad: "mensual",
      p2_concepto: "", p2_precio: "",
    }),
    disponibles
  )
  assert.equal(r.ok, true)
  assert.deepEqual(r.contenido.partidas, [
    { concepto: "Alta y puesta en marcha", cantidad: 1, precioCent: 95000, periodicidad: "unico" },
    { concepto: "Mantenimiento", cantidad: 1, precioCent: 1500, periodicidad: "mensual" },
  ])
})

test("el editor se rellena con lo guardado y al leerlo sale lo mismo (ida y vuelta)", () => {
  const contenido = {
    titulo: "Contrato AutoClinic", ivaPct: 21, notas: "Una nota.",
    clausulas: [{ id: "id-resp", codigo: "RESP-01", version: 2 }, { id: "id-pago", codigo: "PAG-02", version: 1 }],
    variables: { plazo_dias: "30", tope_meses: "12" },
    partidas: [
      { concepto: "Alta", cantidad: 2, precioCent: 95050, periodicidad: "unico" },
      { concepto: "Cuota", cantidad: 1, precioCent: 5900, periodicidad: "mensual" },
    ],
  }
  const valores = valoresDeContenido(contenido)
  assert.equal(valores.p0_precio, "950,50")
  assert.equal(valores["clausula_id-resp"], "on")
  const otra = leerContenido((campo) => valores[campo] ?? "", disponibles)
  assert.equal(otra.ok, true)
  assert.deepEqual(otra.contenido, contenido)
})

test("leer el editor: errores claros", () => {
  assert.equal(leerContenido(de({ titulo: "" }), disponibles).error, "doc-titulo")
  assert.equal(leerContenido(de({ titulo: "X", iva: "abc" }), disponibles).error, "doc-iva")
  assert.equal(leerContenido(de({ titulo: "X", iva: "99" }), disponibles).error, "doc-iva")
  assert.equal(leerContenido(de({ titulo: "X", p0_precio: "10" }), disponibles).error, "doc-partida-concepto")
  assert.equal(leerContenido(de({ titulo: "X", p0_concepto: "a", p0_precio: "xx" }), disponibles).error, "doc-partida-precio")
  assert.equal(leerContenido(de({ titulo: "X", p0_concepto: "a", p0_precio: "5", p0_cantidad: "0" }), disponibles).error, "doc-partida-cantidad")
  assert.equal(leerContenido(de({ titulo: "X", notas: "x".repeat(3001) }), disponibles).error, "doc-largo")
  // IVA vacío = 21; IVA 0 es válido.
  assert.equal(leerContenido(de({ titulo: "X" }), disponibles).contenido.ivaPct, 21)
  assert.equal(leerContenido(de({ titulo: "X", iva: "0" }), disponibles).contenido.ivaPct, 0)
})

function montar(extra = {}) {
  const contenido = {
    titulo: "Contrato", clausulas: [
      { id: "id-pago", codigo: "PAG-02", version: 1 },
      { id: "id-resp", codigo: "RESP-01", version: 2 },
    ],
    variables: { plazo_dias: "30", tope_meses: "12" },
    partidas: [{ concepto: "Alta", cantidad: 1, precioCent: 95000, periodicidad: "unico" }],
    notas: "Primera nota.\n\nSegunda nota.", ivaPct: 21, ...extra,
  }
  return {
    contenido,
    montado: montarDocumento({ contenido, clausulas: disponibles, numero: "C-2026-0001", servicio: "autoclinic", fecha: "2026-11-25", cliente, propus }),
  }
}

test("montar: las variables automáticas se rellenan con los datos del cliente y de Propus", () => {
  const { montado } = montar()
  assert.equal(montado.faltan.length, 0)
  assert.equal(montado.clausulas[0].parrafos[0], "Clínica Ejemplo S.L. pagará a Iberium Group LLC en 30 días.")
  assert.equal(montado.clausulas[0].parrafos.length, 2)
  assert.equal(montado.clausulas[1].parrafos[0], "Tope de 12 meses.")
  assert.deepEqual(montado.clausulas.map((c) => c.numero), [1, 2])
  assert.deepEqual(montado.notas, ["Primera nota.", "Segunda nota."])
  assert.equal(montado.totales.unicoTotal, 114950)
})

test("montar: nadie reescribe los datos del cliente con una variable manual", () => {
  const { montado } = montar({ variables: { plazo_dias: "30", cliente_nombre: "OTRO S.A." } })
  assert.match(montado.clausulas[0].parrafos[0], /^Clínica Ejemplo S\.L\. pagará/)
})

test("montar: las variables sin valor se listan y se quedan a la vista", () => {
  const { montado } = montar({ variables: { plazo_dias: "30" } })
  assert.deepEqual(montado.faltan, ["tope_meses"])
  assert.equal(montado.clausulas[1].parrafos[0], "Tope de {{tope_meses}} meses.")
})

test("emitir: sin problemas cuando todo está validado y relleno", () => {
  const { contenido, montado } = montar()
  assert.deepEqual(
    problemasParaEmitir({ tipo: "contrato", contenido, clausulas: disponibles, montado, propusCompleto: true }),
    []
  )
})

test("emitir: no sale con una cláusula sin validar, con variables vacías o sin datos de Propus", () => {
  const { contenido, montado } = montar({
    clausulas: [{ id: "id-borr", codigo: "SOP-04", version: 1 }, { id: "id-resp", codigo: "RESP-01", version: 2 }],
    variables: {},
  })
  const problemas = problemasParaEmitir({ tipo: "contrato", contenido, clausulas: disponibles, montado, propusCompleto: false })
  const codigos = problemas.map((p) => p.codigo)
  assert.ok(codigos.includes("emitir-clausula-no-validada"))
  assert.equal(problemas.find((p) => p.codigo === "emitir-clausula-no-validada").detalle, "SOP-04")
  assert.ok(codigos.includes("emitir-faltan-variables"))
  assert.ok(codigos.includes("emitir-faltan-datos-propus"))
})

test("emitir: un presupuesto necesita partidas y un contrato, cláusulas", () => {
  const vacio = montar({ clausulas: [], partidas: [] })
  assert.deepEqual(
    problemasParaEmitir({ tipo: "presupuesto", contenido: vacio.contenido, clausulas: disponibles, montado: vacio.montado, propusCompleto: true }).map((p) => p.codigo),
    ["emitir-sin-partidas"]
  )
  assert.deepEqual(
    problemasParaEmitir({ tipo: "contrato", contenido: vacio.contenido, clausulas: disponibles, montado: vacio.montado, propusCompleto: true }).map((p) => p.codigo),
    ["emitir-sin-clausulas"]
  )
})

test("emitir: una cláusula retirada tampoco sale", () => {
  const retirada = disponibles.map((c) => (c.id === "id-resp" ? { ...c, estado: "retirada" } : c))
  const { contenido, montado } = montar()
  const p = problemasParaEmitir({ tipo: "contrato", contenido, clausulas: retirada, montado, propusCompleto: true })
  assert.deepEqual(p, [{ codigo: "emitir-clausula-no-validada", detalle: "RESP-01" }])
})

test("textos: fecha en letras, domicilio en una línea y párrafos", () => {
  assert.equal(fechaEnLetras("2026-11-05"), "5 de noviembre de 2026")
  assert.equal(domicilioEnUnaLinea(cliente), "Calle Mayor 1, 22300 Barbastro (Huesca), España")
  assert.equal(domicilioEnUnaLinea({ ...cliente, direccion: "", codigoPostal: "", provincia: "" }), "Barbastro, España")
  assert.deepEqual(aParrafos("Uno\nmisma línea\n\n\nDos\n"), ["Uno\nmisma línea", "Dos"])
})

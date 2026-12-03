// Pruebas del modelo de documentos: importes, variables, estados y conservación.
// Se ejecutan con `npm test` (node --test).
import test from "node:test"
import assert from "node:assert/strict"
import {
  conservarHasta,
  contenidosIguales,
  esVariableAutomatica,
  eurosACentimos,
  formatearEuros,
  formatearNumero,
  sumarAFecha,
  sustituirVariables,
  totales,
  transicionesDe,
  variablesManuales,
  bloquesDeTotales,
  esAnexo,
  resumenDeImportes,
} from "./modelo.ts"

test("importes: comas, puntos, miles y el símbolo del euro", () => {
  const casos = {
    "750": 75000,
    "750,5": 75050,
    "750.50": 75050,
    "1.234,56": 123456,
    "1234.56 €": 123456,
    "1.234": 123400,
    "1.000.000": 100000000,
    "0,99": 99,
    "10": 1000,
  }
  for (const [texto, esperado] of Object.entries(casos)) assert.equal(eurosACentimos(texto), esperado, texto)
})

test("importes: lo que no es un importe da null", () => {
  for (const mal of ["", "abc", "-5", ",5", "1.2.3", "€", "12,3456", "1.23.456,78", "5 euros"]) {
    assert.equal(eurosACentimos(mal), null, mal)
  }
})

test("importes: tres cifras tras el único separador son miles, no decimales", () => {
  assert.equal(eurosACentimos("12,345"), 1234500)
  assert.equal(eurosACentimos("10.999"), 1099900)
})

test("formato: punto de miles y coma decimal, también con cuatro cifras", () => {
  assert.equal(formatearEuros(123456), "1.234,56 €")
  assert.equal(formatearEuros(5), "0,05 €")
  assert.equal(formatearEuros(100000000), "1.000.000,00 €")
  assert.equal(formatearEuros(95000), "950,00 €")
  assert.equal(formatearEuros(-1050), "-10,50 €")
})

test("totales: únicos y mensuales por separado, con su IVA", () => {
  const partidas = [
    { concepto: "Alta", cantidad: 1, precioCent: 95000, periodicidad: "unico" },
    { concepto: "Extra", cantidad: 2, precioCent: 1000, periodicidad: "unico" },
    { concepto: "Mantenimiento", cantidad: 1, precioCent: 2000, periodicidad: "mensual" },
  ]
  const t = totales(partidas, 21)
  assert.equal(t.unicoBase, 97000)
  assert.equal(t.unicoIva, 20370)
  assert.equal(t.unicoTotal, 117370)
  assert.equal(t.mensualBase, 2000)
  assert.equal(t.mensualIva, 420)
  assert.equal(t.mensualTotal, 2420)
  const sinIva = totales(partidas, 0)
  assert.equal(sinIva.unicoTotal, 97000)
  assert.deepEqual(totales([], 21), {
    unicoBase: 0, unicoIva: 0, unicoTotal: 0, mensualBase: 0, mensualIva: 0, mensualTotal: 0,
    anualBase: 0, anualIva: 0, anualTotal: 0,
  })
})

test("totales: el pago anual va en su propio bloque", () => {
  const partidas = [
    { concepto: "Alta", cantidad: 1, precioCent: 85000, periodicidad: "unico" },
    { concepto: "Plan Pro anual", cantidad: 1, precioCent: 18600, periodicidad: "anual" },
  ]
  const t = totales(partidas, 21)
  assert.equal(t.anualBase, 18600)
  assert.equal(t.anualIva, 3906)
  assert.equal(t.mensualBase, 0)
  assert.deepEqual(
    bloquesDeTotales(partidas, 21).map((b) => [b.periodicidad, b.total]),
    [["unico", 102850], ["anual", 22506]]
  )
})

test("resumen: lo que se paga por periodicidad y, si se indica, lo que valdría por separado", () => {
  const r = resumenDeImportes([
    { concepto: "Alta", cantidad: 1, precioCent: 85000, periodicidad: "unico" },
    { concepto: "Plan Básico", cantidad: 1, precioCent: 1000, periodicidad: "mensual", valorCent: 7000 },
    { concepto: "SES", cantidad: 1, precioCent: 1500, periodicidad: "mensual" },
  ])
  assert.deepEqual(r, [
    { periodicidad: "unico", baseCent: 85000, valorCent: null },
    // El valor suma lo que vale cada partida suelta: 70 € + 15 € (la que no lo indica cuenta su precio).
    { periodicidad: "mensual", baseCent: 2500, valorCent: 8500 },
  ])
  // Un «valor» que no supera a lo que se paga no se enseña: no presume de nada.
  assert.deepEqual(resumenDeImportes([{ concepto: "x", cantidad: 1, precioCent: 1000, periodicidad: "mensual", valorCent: 900 }]), [
    { periodicidad: "mensual", baseCent: 1000, valorCent: null },
  ])
  assert.equal(esAnexo("ANX-04"), true)
  assert.equal(esAnexo("RP-04"), false)
})

test("totales: el IVA se redondea al céntimo, no se arrastran decimales", () => {
  const t = totales([{ concepto: "x", cantidad: 3, precioCent: 3333, periodicidad: "unico" }], 21)
  assert.equal(t.unicoBase, 9999)
  assert.equal(t.unicoIva, 2100) // 2099,79 → 2100
  assert.ok(Number.isInteger(t.unicoTotal))
})

test("contenidos: iguales aunque las claves vengan en otro orden (como las devuelve jsonb)", () => {
  const a = {
    titulo: "T", clausulas: [{ id: "1", codigo: "A-01", version: 1 }], variables: { b: "2", a: "1" },
    partidas: [{ concepto: "X", cantidad: 1, precioCent: 100, periodicidad: "unico" }], notas: "", ivaPct: 21,
  }
  const b = {
    ivaPct: 21, notas: "", variables: { a: "1", b: "2" }, titulo: "T",
    partidas: [{ periodicidad: "unico", precioCent: 100, concepto: "X", cantidad: 1 }],
    clausulas: [{ version: 1, codigo: "A-01", id: "1" }],
  }
  assert.ok(contenidosIguales(a, b))
  assert.equal(contenidosIguales(a, { ...b, ivaPct: 0 }), false)
  // El orden de los ELEMENTOS de una lista sí importa (el orden de las cláusulas es el del contrato).
  const dos = { ...a, clausulas: [{ id: "1", codigo: "A-01", version: 1 }, { id: "2", codigo: "B-01", version: 1 }] }
  assert.equal(contenidosIguales(dos, { ...dos, clausulas: [...dos.clausulas].reverse() }), false)
})

test("números de documento: letra, año y secuencia con ceros", () => {
  assert.equal(formatearNumero("presupuesto", 2026, 7), "P-2026-0007")
  assert.equal(formatearNumero("contrato", 2026, 8), "C-2026-0008")
  assert.equal(formatearNumero("encargo_tratamiento", 2027, 12345), "E-2027-12345")
})

test("variables: las automáticas no se piden a nadie", () => {
  assert.ok(esVariableAutomatica("cliente_nombre"))
  assert.equal(esVariableAutomatica("plazo_dias"), false)
  assert.deepEqual(variablesManuales(["cliente_nombre", "plazo_dias", "fecha", "tope_meses"]), [
    "plazo_dias",
    "tope_meses",
  ])
})

test("sustituir variables: rellena las que hay y avisa de las que faltan", () => {
  const r = sustituirVariables("Plazo {{plazo}} días para {{cliente}}; otra vez {{plazo}} y {{ vacia }}.", {
    plazo: "30",
    cliente: "Clínica Ejemplo",
    vacia: "  ",
  })
  assert.equal(r.texto, "Plazo 30 días para Clínica Ejemplo; otra vez 30 y {{ vacia }}.")
  assert.deepEqual(r.faltan, ["vacia"])
  assert.deepEqual(sustituirVariables("sin variables", {}), { texto: "sin variables", faltan: [] })
})

test("un valor con llaves no se vuelve a sustituir (no hay inyección en cadena)", () => {
  const r = sustituirVariables("A {{a}}", { a: "{{b}}", b: "SECRETO" })
  assert.equal(r.texto, "A {{b}}")
})

test("estados: el presupuesto se acepta, el contrato se firma, y lo cerrado no se mueve", () => {
  assert.deepEqual(transicionesDe("presupuesto", "borrador"), ["enviado", "anulado"])
  assert.deepEqual(transicionesDe("presupuesto", "enviado"), ["aceptado", "rechazado", "caducado", "anulado"])
  assert.deepEqual(transicionesDe("contrato", "enviado"), ["firmado", "rechazado", "caducado", "anulado"])
  assert.deepEqual(transicionesDe("encargo_tratamiento", "enviado"), ["firmado", "rechazado", "caducado", "anulado"])
  assert.deepEqual(transicionesDe("contrato", "firmado"), ["anulado"])
  for (const cerrado of ["rechazado", "caducado", "anulado"]) {
    assert.deepEqual(transicionesDe("contrato", cerrado), [])
  }
})

test("fechas: sumar años, meses y días sin pasarse de mes", () => {
  assert.equal(sumarAFecha("2026-11-25", { anios: 6 }), "2032-11-25")
  assert.equal(sumarAFecha("2026-11-25", { meses: 12 }), "2027-11-25")
  assert.equal(sumarAFecha("2026-11-25", { dias: 30 }), "2026-12-25")
  assert.equal(sumarAFecha("2024-02-29", { anios: 6 }), "2030-02-28")
  assert.equal(sumarAFecha("2026-01-31", { meses: 1 }), "2026-02-28")
  assert.equal(sumarAFecha("2026-12-31", { dias: 1 }), "2027-01-01")
})

test("conservación: 6 años lo aceptado o firmado, 12 meses lo que no cuajó, 30 días los borradores", () => {
  assert.equal(conservarHasta("firmado", "2026-11-25"), "2032-11-25")
  assert.equal(conservarHasta("aceptado", "2026-11-25"), "2032-11-25")
  for (const estado of ["enviado", "rechazado", "caducado", "anulado"]) {
    assert.equal(conservarHasta(estado, "2026-11-25"), "2027-11-25", estado)
  }
  assert.equal(conservarHasta("borrador", "2026-11-25"), "2026-12-25")
})

/**
 * Genera el PDF de un documento montado (presupuesto, contrato o contrato de
 * encargo). Solo maquetación: el texto ya viene de las cláusulas validadas y de
 * los datos del cliente, montado en `montaje.ts`.
 *
 * Usa las fuentes estándar de PDF (Helvetica): no hace falta ningún fichero de
 * fuentes y por eso funciona igual en local y en el contenedor. Esas fuentes
 * cubren el castellano (tildes, ñ, «», €, comillas y rayas); lo que no cubran se
 * sustituye por «?» y se avisa en `sustituidos`.
 *
 * El resultado es DETERMINISTA: las fechas del PDF son las del documento y no
 * las de «ahora», así que el mismo documento da siempre los mismos bytes (y la
 * misma huella) y no se archivan copias repetidas.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import { fechaEnLetras, type DocumentoMontado } from "./montaje.ts"
import {
  NOMBRE_PERIODICIDAD,
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  formatearEuros,
  importeDePartida,
  type Servicio,
  type TipoDocumento,
} from "./modelo.ts"

const A4 = { ancho: 595.28, alto: 841.89 }
const MARGEN = { izq: 56, der: 56, arriba: 60, abajo: 64 }
const ANCHO_UTIL = A4.ancho - MARGEN.izq - MARGEN.der

const NEGRO = rgb(0.1, 0.1, 0.12)
const GRIS = rgb(0.4, 0.4, 0.45)
const GRIS_CLARO = rgb(0.82, 0.82, 0.85)
const FONDO = rgb(0.955, 0.955, 0.965)

export type MetaPdf = {
  tipo: TipoDocumento
  servicio: Servicio
  version: number
  /** «AAAA-MM-DD», solo presupuestos. */
  validoHasta: string | null
  /** Un borrador lleva marca de agua y no debe archivarse ni enviarse. */
  borrador: boolean
}

export type ResultadoPdf = {
  bytes: Uint8Array
  paginas: number
  /** Caracteres que la fuente no admite y se han cambiado por «?», sin repetir. */
  sustituidos: string[]
}

/** Fecha fija del documento (las 12:00 UTC de su día), para que el PDF sea reproducible. */
function fechaDelDocumento(iso: string): Date {
  const [a, m, d] = iso.split("-").map(Number)
  return new Date(Date.UTC(a, m - 1, d, 12, 0, 0))
}

class Maquetador {
  readonly doc: PDFDocument
  readonly normal: PDFFont
  readonly negrita: PDFFont
  readonly sustituidos = new Set<string>()
  private readonly admitidos: Set<number>
  page!: PDFPage
  y = 0

  private constructor(doc: PDFDocument, normal: PDFFont, negrita: PDFFont) {
    this.doc = doc
    this.normal = normal
    this.negrita = negrita
    this.admitidos = new Set(normal.getCharacterSet())
    this.nuevaPagina()
  }

  static async crear(): Promise<Maquetador> {
    const doc = await PDFDocument.create({ updateMetadata: false })
    const normal = await doc.embedFont(StandardFonts.Helvetica)
    const negrita = await doc.embedFont(StandardFonts.HelveticaBold)
    return new Maquetador(doc, normal, negrita)
  }

  nuevaPagina(): void {
    this.page = this.doc.addPage([A4.ancho, A4.alto])
    this.y = A4.alto - MARGEN.arriba
  }

  /** Si no caben `alto` puntos en lo que queda de página, salta a la siguiente. */
  asegurar(alto: number): void {
    if (this.y - alto < MARGEN.abajo) this.nuevaPagina()
  }

  /** Pasa el texto a lo que admite la fuente: quita controles y cambia lo raro por «?». */
  limpiar(texto: string): string {
    let salida = ""
    for (const ch of texto.replace(/\t/g, "  ").replace(/\r/g, "")) {
      const cp = ch.codePointAt(0) ?? 0
      if (ch === "\n") salida += ch
      else if (cp < 32) continue
      else if (this.admitidos.has(cp)) salida += ch
      else {
        this.sustituidos.add(ch)
        salida += "?"
      }
    }
    return salida
  }

  ancho(texto: string, fuente: PDFFont, tam: number): number {
    return fuente.widthOfTextAtSize(texto, tam)
  }

  /** Parte un texto en líneas que caben en `ancho`; respeta los saltos de línea y las palabras largas. */
  partir(texto: string, fuente: PDFFont, tam: number, ancho: number): string[] {
    const lineas: string[] = []
    for (const original of this.limpiar(texto).split("\n")) {
      if (original.trim() === "") {
        lineas.push("")
        continue
      }
      let actual = ""
      for (const palabra of original.split(/ +/)) {
        const prueba = actual ? `${actual} ${palabra}` : palabra
        if (this.ancho(prueba, fuente, tam) <= ancho) {
          actual = prueba
          continue
        }
        if (actual) lineas.push(actual)
        // Una palabra más ancha que la línea (una URL, un hash) se corta donde haga falta.
        let resto = palabra
        while (this.ancho(resto, fuente, tam) > ancho) {
          let corte = resto.length - 1
          while (corte > 1 && this.ancho(resto.slice(0, corte), fuente, tam) > ancho) corte--
          lineas.push(resto.slice(0, corte))
          resto = resto.slice(corte)
        }
        actual = resto
      }
      lineas.push(actual)
    }
    return lineas
  }

  /** Escribe un bloque de texto con salto de página automático. Devuelve las líneas escritas. */
  bloque(
    texto: string,
    opciones: {
      fuente?: PDFFont
      tam?: number
      color?: ReturnType<typeof rgb>
      x?: number
      ancho?: number
      interlineado?: number
      alinear?: "izq" | "der"
      despues?: number
    } = {}
  ): number {
    const fuente = opciones.fuente ?? this.normal
    const tam = opciones.tam ?? 10
    const x = opciones.x ?? MARGEN.izq
    const ancho = opciones.ancho ?? ANCHO_UTIL
    const paso = tam * (opciones.interlineado ?? 1.35)
    const lineas = this.partir(texto, fuente, tam, ancho)
    for (const linea of lineas) {
      this.asegurar(paso)
      this.y -= paso
      if (linea) {
        const posX = opciones.alinear === "der" ? x + ancho - this.ancho(linea, fuente, tam) : x
        this.page.drawText(linea, { x: posX, y: this.y, size: tam, font: fuente, color: opciones.color ?? NEGRO })
      }
    }
    this.y -= opciones.despues ?? 0
    return lineas.length
  }

  linea(grosor = 0.6, color = GRIS_CLARO): void {
    this.page.drawLine({
      start: { x: MARGEN.izq, y: this.y },
      end: { x: A4.ancho - MARGEN.der, y: this.y },
      thickness: grosor,
      color,
    })
  }
}

/** Cabecera: quién emite, a la izquierda; número, fecha y versión, a la derecha. */
function cabecera(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  const arriba = m.y
  m.bloque(d.propus.nombre, { fuente: m.negrita, tam: 13, ancho: ANCHO_UTIL * 0.58, despues: 2 })
  for (const linea of [d.propus.identificacion, d.propus.domicilio, d.propus.correo].filter(Boolean)) {
    m.bloque(linea, { tam: 8.5, color: GRIS, ancho: ANCHO_UTIL * 0.58 })
  }
  const yIzq = m.y

  m.y = arriba
  const x = MARGEN.izq + ANCHO_UTIL * 0.6
  const ancho = ANCHO_UTIL * 0.4
  m.bloque(d.numero, { fuente: m.negrita, tam: 13, x, ancho, alinear: "der", despues: 2 })
  m.bloque(fechaEnLetras(d.fecha), { tam: 8.5, color: GRIS, x, ancho, alinear: "der" })
  m.bloque(`Versión ${meta.version}`, { tam: 8.5, color: GRIS, x, ancho, alinear: "der" })
  if (meta.validoHasta) {
    m.bloque(`Válido hasta el ${fechaEnLetras(meta.validoHasta)}`, { tam: 8.5, color: GRIS, x, ancho, alinear: "der" })
  }
  m.y = Math.min(yIzq, m.y) - 10
  m.linea(0.8, GRIS)
  m.y -= 14
}

function titulo(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  m.bloque(`${NOMBRE_TIPO[meta.tipo].toUpperCase()} · ${NOMBRE_SERVICIO[meta.servicio].toUpperCase()}`, {
    tam: 8.5,
    color: GRIS,
    despues: 3,
  })
  m.bloque(d.titulo, { fuente: m.negrita, tam: 19, interlineado: 1.2, despues: 14 })
}

/** Las dos partes, lado a lado, como datos (no como cláusulas). */
function partes(m: Maquetador, d: DocumentoMontado): void {
  const gap = 14
  const ancho = (ANCHO_UTIL - gap) / 2
  const relleno = 9
  const columnas = [
    {
      rotulo: "PRESTADOR",
      lineas: [d.propus.nombre, d.propus.identificacion, d.propus.domicilio, d.propus.correo].filter(Boolean),
    },
    {
      rotulo: "CLIENTE",
      lineas: [
        d.cliente.nombreFiscal,
        `NIF ${d.cliente.nif}`,
        [d.cliente.direccion, [d.cliente.codigoPostal, d.cliente.municipio].filter(Boolean).join(" "), d.cliente.pais]
          .filter(Boolean)
          .join(", "),
        d.cliente.representante
          ? `Representado por ${d.cliente.representante}${d.cliente.cargoRepresentante ? ` (${d.cliente.cargoRepresentante})` : ""}`
          : "",
      ].filter(Boolean),
    },
  ]
  // Altura = la de la columna más alta, calculada antes de dibujar.
  const alturas = columnas.map((c) => {
    const n = c.lineas.reduce((a, l) => a + m.partir(l, m.normal, 9, ancho - relleno * 2).length, 0)
    return relleno * 2 + 12 + n * 9 * 1.35
  })
  const alto = Math.max(...alturas)
  m.asegurar(alto + 10)
  const arriba = m.y
  columnas.forEach((c, i) => {
    const x = MARGEN.izq + i * (ancho + gap)
    m.page.drawRectangle({ x, y: arriba - alto, width: ancho, height: alto, color: FONDO })
    m.y = arriba - relleno
    m.bloque(c.rotulo, { fuente: m.negrita, tam: 7.5, color: GRIS, x: x + relleno, ancho: ancho - relleno * 2, despues: 2 })
    c.lineas.forEach((l, j) =>
      m.bloque(l, {
        fuente: j === 0 ? m.negrita : m.normal,
        tam: 9,
        x: x + relleno,
        ancho: ancho - relleno * 2,
      })
    )
  })
  m.y = arriba - alto - 16
}

/** Tabla de partidas y totales (pago único y mensual por separado). */
function importes(m: Maquetador, d: DocumentoMontado): void {
  if (d.partidas.length === 0) return
  m.bloque("Importes", { fuente: m.negrita, tam: 11, despues: 6 })

  const cols = { cant: 34, precio: 78, importe: 82, per: 66 }
  const anchoConcepto = ANCHO_UTIL - cols.cant - cols.precio - cols.importe - cols.per - 4 * 6
  const x = {
    concepto: MARGEN.izq,
    cant: MARGEN.izq + anchoConcepto + 6,
    precio: MARGEN.izq + anchoConcepto + 6 + cols.cant + 6,
    importe: MARGEN.izq + anchoConcepto + 6 + cols.cant + 6 + cols.precio + 6,
    per: MARGEN.izq + anchoConcepto + 6 + cols.cant + 6 + cols.precio + 6 + cols.importe + 6,
  }

  const cabeceraTabla = () => {
    m.asegurar(22)
    const base = m.y
    m.bloque("Concepto", { fuente: m.negrita, tam: 8, color: GRIS, x: x.concepto, ancho: anchoConcepto })
    m.y = base
    m.bloque("Cant.", { fuente: m.negrita, tam: 8, color: GRIS, x: x.cant, ancho: cols.cant, alinear: "der" })
    m.y = base
    m.bloque("Precio", { fuente: m.negrita, tam: 8, color: GRIS, x: x.precio, ancho: cols.precio, alinear: "der" })
    m.y = base
    m.bloque("Importe", { fuente: m.negrita, tam: 8, color: GRIS, x: x.importe, ancho: cols.importe, alinear: "der" })
    m.y = base
    m.bloque("Periodo", { fuente: m.negrita, tam: 8, color: GRIS, x: x.per, ancho: cols.per })
    m.y -= 3
    m.linea()
  }
  cabeceraTabla()

  for (const p of d.partidas) {
    const lineas = m.partir(p.concepto, m.normal, 9, anchoConcepto).length
    m.asegurar(lineas * 9 * 1.35 + 8)
    m.y -= 4
    const base = m.y
    m.bloque(p.concepto, { tam: 9, x: x.concepto, ancho: anchoConcepto })
    const fin = m.y
    m.y = base
    m.bloque(String(p.cantidad), { tam: 9, x: x.cant, ancho: cols.cant, alinear: "der" })
    m.y = base
    m.bloque(formatearEuros(p.precioCent), { tam: 9, x: x.precio, ancho: cols.precio, alinear: "der" })
    m.y = base
    m.bloque(formatearEuros(importeDePartida(p)), { tam: 9, x: x.importe, ancho: cols.importe, alinear: "der" })
    m.y = base
    m.bloque(NOMBRE_PERIODICIDAD[p.periodicidad], { tam: 9, x: x.per, ancho: cols.per })
    m.y = Math.min(fin, m.y)
    m.y -= 2
    m.linea(0.4)
  }

  m.y -= 8
  const t = d.totales
  const filaTotal = (rotulo: string, valor: number, fuerte = false) => {
    m.asegurar(14)
    const base = m.y
    m.bloque(rotulo, {
      fuente: fuerte ? m.negrita : m.normal,
      tam: 9,
      x: x.precio - 60,
      ancho: cols.precio + 60,
      alinear: "der",
      color: fuerte ? NEGRO : GRIS,
    })
    m.y = base
    m.bloque(formatearEuros(valor), {
      fuente: fuerte ? m.negrita : m.normal,
      tam: 9,
      x: x.importe,
      ancho: cols.importe,
      alinear: "der",
    })
  }
  const hayUnico = d.partidas.some((p) => p.periodicidad === "unico")
  const hayMensual = d.partidas.some((p) => p.periodicidad === "mensual")
  if (hayUnico) {
    filaTotal("Pago único, sin IVA", t.unicoBase)
    if (d.ivaPct > 0) filaTotal(`IVA ${d.ivaPct} %`, t.unicoIva)
    filaTotal(d.ivaPct > 0 ? "Total pago único" : "Total pago único (sin IVA)", t.unicoTotal, true)
  }
  if (hayUnico && hayMensual) m.y -= 6
  if (hayMensual) {
    filaTotal("Cuota mensual, sin IVA", t.mensualBase)
    if (d.ivaPct > 0) filaTotal(`IVA ${d.ivaPct} %`, t.mensualIva)
    filaTotal(d.ivaPct > 0 ? "Total al mes" : "Total al mes (sin IVA)", t.mensualTotal, true)
  }
  if (d.ivaPct === 0) {
    m.y -= 4
    m.bloque("Importes sin IVA. El tratamiento del IVA se indica en las cláusulas del documento.", {
      tam: 8,
      color: GRIS,
    })
  }
  m.y -= 14
}

function clausulas(m: Maquetador, d: DocumentoMontado): void {
  for (const c of d.clausulas) {
    m.asegurar(60) // el título no se queda solo al final de una página
    m.bloque(`${c.numero}. ${c.titulo}`, { fuente: m.negrita, tam: 11, despues: 4 })
    for (const parrafo of c.parrafos) m.bloque(parrafo, { tam: 10, interlineado: 1.4, despues: 5 })
    m.y -= 6
  }
}

function notas(m: Maquetador, d: DocumentoMontado): void {
  if (d.notas.length === 0) return
  m.asegurar(50)
  m.bloque("Notas", { fuente: m.negrita, tam: 11, despues: 4 })
  for (const n of d.notas) m.bloque(n, { tam: 10, interlineado: 1.4, despues: 5 })
  m.y -= 6
}

/** Bloque de firmas: contratos y encargos las llevan las dos; el presupuesto, la conformidad del cliente. */
function firmas(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  const alto = 110
  m.asegurar(alto + 24)
  m.y -= 18
  const gap = 28
  const ancho = (ANCHO_UTIL - gap) / 2
  const arriba = m.y
  const columnas =
    meta.tipo === "presupuesto"
      ? [{ rotulo: `Conforme del cliente`, nombre: d.cliente.nombreFiscal }]
      : [
          { rotulo: "Por el prestador", nombre: d.propus.nombre },
          { rotulo: "Por el cliente", nombre: d.cliente.nombreFiscal },
        ]
  columnas.forEach((c, i) => {
    const x = MARGEN.izq + i * (ancho + gap)
    m.y = arriba
    m.bloque(c.rotulo, { fuente: m.negrita, tam: 9, x, ancho })
    m.bloque(c.nombre, { tam: 9, color: GRIS, x, ancho })
    // Espacio para la firma y, debajo, la línea con los datos del firmante.
    const yLinea = arriba - alto + 40
    m.page.drawLine({ start: { x, y: yLinea }, end: { x: x + ancho, y: yLinea }, thickness: 0.6, color: GRIS })
    m.page.drawText("Firma, nombre y fecha", { x, y: yLinea - 11, size: 7.5, font: m.normal, color: GRIS })
  })
  m.y = arriba - alto
}

/** Pie de cada página y marca de agua de borrador. Va al final, cuando ya se sabe cuántas páginas hay. */
function decorar(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  const paginas = m.doc.getPages()
  paginas.forEach((pagina, i) => {
    const pie = m.limpiar(`${d.numero} · versión ${meta.version} · ${d.propus.nombre}`)
    pagina.drawLine({
      start: { x: MARGEN.izq, y: 44 },
      end: { x: A4.ancho - MARGEN.der, y: 44 },
      thickness: 0.4,
      color: GRIS_CLARO,
    })
    pagina.drawText(pie, { x: MARGEN.izq, y: 32, size: 7.5, font: m.normal, color: GRIS })
    const numero = `Página ${i + 1} de ${paginas.length}`
    pagina.drawText(numero, {
      x: A4.ancho - MARGEN.der - m.ancho(numero, m.normal, 7.5),
      y: 32,
      size: 7.5,
      font: m.normal,
      color: GRIS,
    })
    if (meta.borrador) {
      const marca = "BORRADOR"
      const tam = 96
      const w = m.ancho(marca, m.negrita, tam)
      pagina.drawText(marca, {
        x: A4.ancho / 2 - (w / 2) * Math.cos(Math.PI / 4),
        y: A4.alto / 2 - (w / 2) * Math.sin(Math.PI / 4),
        size: tam,
        font: m.negrita,
        color: rgb(0.86, 0.86, 0.89),
        rotate: degrees(45),
        opacity: 0.4,
      })
    }
  })
}

/** Genera el PDF. No toca la base de datos ni el disco: devuelve los bytes. */
export async function generarPdf(documento: DocumentoMontado, meta: MetaPdf): Promise<ResultadoPdf> {
  const m = await Maquetador.crear()
  cabecera(m, documento, meta)
  titulo(m, documento, meta)
  partes(m, documento)
  importes(m, documento)
  clausulas(m, documento)
  notas(m, documento)
  firmas(m, documento, meta)
  decorar(m, documento, meta)

  const fecha = fechaDelDocumento(documento.fecha)
  m.doc.setTitle(m.limpiar(`${documento.numero} · ${documento.titulo}`))
  m.doc.setAuthor(m.limpiar(documento.propus.nombre))
  m.doc.setProducer("Propus")
  m.doc.setCreator("Propus")
  m.doc.setCreationDate(fecha)
  m.doc.setModificationDate(fecha)

  const bytes = await m.doc.save({ useObjectStreams: false })
  return { bytes, paginas: m.doc.getPageCount(), sustituidos: [...m.sustituidos] }
}

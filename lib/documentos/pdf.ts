/**
 * Genera el PDF de un documento montado (presupuesto, contrato o contrato de
 * encargo). Solo maquetación: el texto ya viene de las cláusulas validadas y de
 * los datos del cliente, montado en `montaje.ts`.
 *
 * Estilo (decidido con Xexu el 25-nov): claro, «llamativo pero discreto». Logo
 * arriba a la izquierda, una franja fina menta → cielo en lo alto de cada página
 * (los colores claros de la web) y cajas con un tinte muy suave. Todo legible
 * también impreso en blanco y negro: el color nunca lleva información.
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
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib"
import { LOGO_PNG_ALTO, LOGO_PNG_ANCHO, LOGO_PNG_BASE64 } from "./logo-pdf.ts"
import {
  domicilioEnUnaLinea,
  fechaEnLetras,
  representacionCliente,
  type BloqueClausula,
  type DocumentoMontado,
} from "./montaje.ts"
import {
  NOMBRE_PERIODICIDAD,
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  ROTULOS_PERIODICIDAD,
  SUFIJO_PERIODICIDAD,
  bloquesDeTotales,
  formatearEuros,
  importeDePartida,
  type Servicio,
  type TipoDocumento,
} from "./modelo.ts"

const A4 = { ancho: 595.28, alto: 841.89 }
const MARGEN = { izq: 56, der: 56, arriba: 60, abajo: 64 }
const ANCHO_UTIL = A4.ancho - MARGEN.izq - MARGEN.der

type Color = ReturnType<typeof rgb>
const NEGRO = rgb(0.1, 0.1, 0.12)
const GRIS = rgb(0.4, 0.4, 0.45)
const GRIS_CLARO = rgb(0.82, 0.82, 0.85)
// Los tonos claros de la web: menta y cielo, y sus tintes casi blancos para las cajas.
const MENTA = rgb(0.43, 0.85, 0.69)
const CIELO = rgb(0.49, 0.78, 0.97)
const TINTE_MENTA = rgb(0.94, 0.985, 0.965)
const TINTE_CIELO = rgb(0.94, 0.97, 0.995)
const BORDE_TINTE = rgb(0.82, 0.9, 0.88)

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

function base64ABytes(b64: string): Uint8Array {
  const binario = atob(b64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}

class Maquetador {
  readonly doc: PDFDocument
  readonly normal: PDFFont
  readonly negrita: PDFFont
  readonly logo: PDFImage
  readonly sustituidos = new Set<string>()
  private readonly admitidos: Set<number>
  page!: PDFPage
  y = 0

  private constructor(doc: PDFDocument, normal: PDFFont, negrita: PDFFont, logo: PDFImage) {
    this.doc = doc
    this.normal = normal
    this.negrita = negrita
    this.logo = logo
    this.admitidos = new Set(normal.getCharacterSet())
    this.nuevaPagina()
  }

  static async crear(): Promise<Maquetador> {
    const doc = await PDFDocument.create({ updateMetadata: false })
    const normal = await doc.embedFont(StandardFonts.Helvetica)
    const negrita = await doc.embedFont(StandardFonts.HelveticaBold)
    const logo = await doc.embedPng(base64ABytes(LOGO_PNG_BASE64))
    return new Maquetador(doc, normal, negrita, logo)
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

  /** Alto que ocupará un bloque de texto (para dibujar la caja antes que el texto). */
  altoDe(texto: string, fuente: PDFFont, tam: number, ancho: number, interlineado = 1.35): number {
    return this.partir(texto, fuente, tam, ancho).length * tam * interlineado
  }

  /** Escribe un bloque de texto con salto de página automático. Devuelve las líneas escritas. */
  bloque(
    texto: string,
    opciones: {
      fuente?: PDFFont
      tam?: number
      color?: Color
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

  /** Caja con tinte suave y borde fino, de `arriba` hacia abajo. */
  caja(x: number, arriba: number, ancho: number, alto: number, fondo: Color): void {
    this.page.drawRectangle({
      x,
      y: arriba - alto,
      width: ancho,
      height: alto,
      color: fondo,
      borderColor: BORDE_TINTE,
      borderWidth: 0.5,
    })
  }
}

/** Mezcla de dos colores (t de 0 a 1), para la franja en degradado. */
function mezclar(a: Color, b: Color, t: number): Color {
  return rgb(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t)
}

/** Franja fina menta → cielo en lo alto de la página (pdf-lib no tiene degradados: se hace a tiras). */
function franja(pagina: PDFPage): void {
  const tiras = 80
  const alto = 5
  const ancho = A4.ancho / tiras
  for (let i = 0; i < tiras; i++) {
    pagina.drawRectangle({
      x: i * ancho,
      y: A4.alto - alto,
      // Un pelo más ancha para que no se vean rendijas entre tiras al ampliar.
      width: ancho + 0.6,
      height: alto,
      color: mezclar(MENTA, CIELO, i / (tiras - 1)),
    })
  }
}

/** Cabecera: logo y quién emite, a la izquierda; número, fecha y versión, a la derecha. */
function cabecera(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  const arriba = m.y
  const altoLogo = 38
  const anchoLogo = (LOGO_PNG_ANCHO / LOGO_PNG_ALTO) * altoLogo
  m.page.drawImage(m.logo, { x: MARGEN.izq, y: arriba - altoLogo + 4, width: anchoLogo, height: altoLogo })

  const xTexto = MARGEN.izq + anchoLogo + 10
  const anchoTexto = ANCHO_UTIL * 0.58 - anchoLogo - 10
  m.bloque(d.propus.nombre || "Propus", { fuente: m.negrita, tam: 13, x: xTexto, ancho: anchoTexto, despues: 2 })
  for (const linea of [d.propus.identificacion, d.propus.domicilio, d.propus.correo].filter(Boolean)) {
    m.bloque(linea, { tam: 8.5, color: GRIS, x: xTexto, ancho: anchoTexto })
  }
  const yIzq = Math.min(m.y, arriba - altoLogo)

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
  m.linea(0.8, GRIS_CLARO)
  m.y -= 14
}

function titulo(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  m.bloque(`${NOMBRE_TIPO[meta.tipo].toUpperCase()} · ${NOMBRE_SERVICIO[meta.servicio].toUpperCase()}`, {
    fuente: m.negrita,
    tam: 8,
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
        domicilioEnUnaLinea(d.cliente),
        representacionCliente(d.cliente),
      ].filter(Boolean),
    },
  ]
  // Altura = la de la columna más alta, calculada antes de dibujar.
  const alturas = columnas.map(
    (c) => relleno * 2 + 12 + c.lineas.reduce((a, l) => a + m.altoDe(l, m.normal, 9, ancho - relleno * 2), 0)
  )
  const alto = Math.max(...alturas)
  m.asegurar(alto + 10)
  const arriba = m.y
  columnas.forEach((c, i) => {
    const x = MARGEN.izq + i * (ancho + gap)
    m.caja(x, arriba, ancho, alto, TINTE_MENTA)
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
  m.y = arriba - alto - 14
}

/**
 * Resumen de lo que se paga, de un vistazo: «Pago único 850 € · Cuota mensual
 * 10 € al mes», cada uno con su «valor por separado» tachado si lo hay.
 */
function resumen(m: Maquetador, d: DocumentoMontado): void {
  if (d.resumen.length === 0) return
  const relleno = 10
  const n = d.resumen.length
  const ancho = (ANCHO_UTIL - relleno * 2) / n
  const hayValor = d.resumen.some((r) => r.valorCent)
  // Rótulo (13) + importe grande (16) + línea del valor por separado (13) si la hay.
  const alto = relleno * 2 + 13 + 16 + (hayValor ? 13 : 0)
  m.asegurar(alto + 14)
  const arriba = m.y
  m.caja(MARGEN.izq, arriba, ANCHO_UTIL, alto, TINTE_CIELO)

  d.resumen.forEach((r, i) => {
    const x = MARGEN.izq + relleno + i * ancho
    m.y = arriba - relleno
    m.bloque(ROTULOS_PERIODICIDAD[r.periodicidad].resumen.toUpperCase(), {
      fuente: m.negrita,
      tam: 7.5,
      color: GRIS,
      x,
      ancho,
      despues: 3,
    })
    // Importe grande y, al lado, «al mes» / «al año» (+ IVA) en pequeño.
    const importe = m.limpiar(formatearEuros(r.baseCent))
    const yImporte = m.y - 15
    m.page.drawText(importe, { x, y: yImporte, size: 15, font: m.negrita, color: NEGRO })
    const coletilla = `${SUFIJO_PERIODICIDAD[r.periodicidad]}${d.ivaPct > 0 ? " + IVA" : ""}`.trim()
    if (coletilla) {
      m.page.drawText(m.limpiar(coletilla), {
        x: x + m.ancho(importe, m.negrita, 15) + 4,
        y: yImporte,
        size: 8.5,
        font: m.normal,
        color: GRIS,
      })
    }
    if (r.valorCent) {
      const rotulo = "Valor por separado: "
      const valor = m.limpiar(formatearEuros(r.valorCent))
      const yValor = yImporte - 13
      m.page.drawText(rotulo, { x, y: yValor, size: 8, font: m.normal, color: GRIS })
      const xValor = x + m.ancho(rotulo, m.normal, 8)
      const anchoValor = m.ancho(valor, m.normal, 8)
      m.page.drawText(valor, { x: xValor, y: yValor, size: 8, font: m.normal, color: GRIS })
      // Tachado: lo que valdría por separado frente a lo que se paga.
      m.page.drawLine({
        start: { x: xValor - 0.5, y: yValor + 2.8 },
        end: { x: xValor + anchoValor + 0.5, y: yValor + 2.8 },
        thickness: 0.7,
        color: GRIS,
      })
    }
  })
  m.y = arriba - alto - 12
}

/** Tabla de partidas y totales (pago único, mensual y anual por separado). */
function importes(m: Maquetador, d: DocumentoMontado): void {
  if (d.partidas.length === 0) return
  m.asegurar(60)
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

  // Cabecera de la tabla sobre una banda con tinte.
  m.asegurar(22)
  m.page.drawRectangle({ x: MARGEN.izq - 4, y: m.y - 15, width: ANCHO_UTIL + 8, height: 15, color: TINTE_MENTA })
  const base = m.y
  m.y -= 1
  m.bloque("Concepto", { fuente: m.negrita, tam: 8, color: GRIS, x: x.concepto, ancho: anchoConcepto })
  m.y = base - 1
  m.bloque("Cant.", { fuente: m.negrita, tam: 8, color: GRIS, x: x.cant, ancho: cols.cant, alinear: "der" })
  m.y = base - 1
  m.bloque("Precio", { fuente: m.negrita, tam: 8, color: GRIS, x: x.precio, ancho: cols.precio, alinear: "der" })
  m.y = base - 1
  m.bloque("Importe", { fuente: m.negrita, tam: 8, color: GRIS, x: x.importe, ancho: cols.importe, alinear: "der" })
  m.y = base - 1
  m.bloque("Periodo", { fuente: m.negrita, tam: 8, color: GRIS, x: x.per, ancho: cols.per })
  m.y = base - 15

  for (const p of d.partidas) {
    const alto = m.altoDe(p.concepto, m.normal, 9, anchoConcepto) + (p.valorCent ? 8 * 1.35 : 0)
    m.asegurar(alto + 8)
    m.y -= 4
    const arriba = m.y
    m.bloque(p.concepto, { tam: 9, x: x.concepto, ancho: anchoConcepto })
    if (p.valorCent) {
      m.bloque(`Valor por separado: ${formatearEuros(p.valorCent)}`, {
        tam: 7.5,
        color: GRIS,
        x: x.concepto,
        ancho: anchoConcepto,
      })
    }
    const fin = m.y
    m.y = arriba
    m.bloque(String(p.cantidad), { tam: 9, x: x.cant, ancho: cols.cant, alinear: "der" })
    m.y = arriba
    m.bloque(formatearEuros(p.precioCent), { tam: 9, x: x.precio, ancho: cols.precio, alinear: "der" })
    m.y = arriba
    m.bloque(formatearEuros(importeDePartida(p)), { tam: 9, x: x.importe, ancho: cols.importe, alinear: "der" })
    m.y = arriba
    m.bloque(NOMBRE_PERIODICIDAD[p.periodicidad], { tam: 9, x: x.per, ancho: cols.per })
    m.y = Math.min(fin, m.y)
    m.y -= 3
    m.linea(0.4)
  }

  m.y -= 8
  const filaTotal = (rotulo: string, valor: number, fuerte = false) => {
    m.asegurar(14)
    const base = m.y
    m.bloque(rotulo, {
      fuente: fuerte ? m.negrita : m.normal,
      tam: 9,
      x: x.precio - 80,
      ancho: cols.precio + 80,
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
  bloquesDeTotales(d.partidas, d.ivaPct).forEach((b, i) => {
    if (i > 0) m.y -= 6
    const r = ROTULOS_PERIODICIDAD[b.periodicidad]
    filaTotal(r.base, b.base)
    if (d.ivaPct > 0) filaTotal(`IVA ${d.ivaPct} %`, b.iva)
    filaTotal(d.ivaPct > 0 ? r.total : `${r.total} (sin IVA)`, b.total, true)
  })
  if (d.ivaPct === 0) {
    m.y -= 4
    // Solo se remite a las cláusulas si el documento las tiene.
    const remision = d.clausulas.length > 0 ? " El tratamiento del IVA se indica en las cláusulas del documento." : ""
    m.bloque(`Importes sin IVA.${remision}`, { tam: 8, color: GRIS })
  }
  m.y -= 12
}

function textoClausula(m: Maquetador, c: BloqueClausula, rotulo: string): void {
  m.asegurar(60) // el título no se queda solo al final de una página
  m.bloque(rotulo, { fuente: m.negrita, tam: 11, despues: 4 })
  for (const parrafo of c.parrafos) m.bloque(parrafo, { tam: 10, interlineado: 1.4, despues: 5 })
  m.y -= 6
}

function clausulas(m: Maquetador, d: DocumentoMontado): void {
  for (const c of d.clausulas) textoClausula(m, c, `${c.numero}. ${c.titulo}`)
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
  // Tres líneas de texto (36), hueco para firmar (46) y el rótulo de debajo (14).
  const texto = 36
  const hueco = 46
  const alto = texto + hueco + 14
  m.asegurar(alto + 14)
  m.y -= 12
  const gap = 28
  const ancho = (ANCHO_UTIL - gap) / 2
  const arriba = m.y
  const firmanteCliente = representacionCliente(d.cliente)
    ? `${d.cliente.representante}${d.cliente.cargoRepresentante ? `, ${d.cliente.cargoRepresentante}` : ""}`
    : ""
  const firmantePropus = d.propus.representante
    ? `${d.propus.representante}${d.propus.cargo ? `, ${d.propus.cargo}` : ""}`
    : ""
  const columnas =
    meta.tipo === "presupuesto"
      ? [{ rotulo: "Conforme del cliente", nombre: d.cliente.nombreFiscal, firmante: firmanteCliente }]
      : [
          { rotulo: "Por el prestador", nombre: d.propus.nombre, firmante: firmantePropus },
          { rotulo: "Por el cliente", nombre: d.cliente.nombreFiscal, firmante: firmanteCliente },
        ]
  columnas.forEach((c, i) => {
    const x = MARGEN.izq + i * (ancho + gap)
    m.y = arriba
    m.bloque(c.rotulo, { fuente: m.negrita, tam: 9, x, ancho })
    m.bloque(c.nombre, { tam: 9, color: GRIS, x, ancho })
    if (c.firmante) m.bloque(`Fdo.: ${c.firmante}`, { tam: 9, color: GRIS, x, ancho })
    // Espacio para la firma y, debajo, la línea con los datos del firmante.
    const yLinea = arriba - texto - hueco
    m.page.drawLine({ start: { x, y: yLinea }, end: { x: x + ancho, y: yLinea }, thickness: 0.6, color: GRIS })
    m.page.drawText("Firma y fecha", { x, y: yLinea - 11, size: 7.5, font: m.normal, color: GRIS })
  })
  m.y = arriba - alto
}

/** Los anexos (ANX-xx): en página nueva, detrás de las firmas, con su propio título. */
function anexos(m: Maquetador, d: DocumentoMontado): void {
  if (d.anexos.length === 0) return
  m.nuevaPagina()
  m.bloque("ANEXOS", { fuente: m.negrita, tam: 8, color: GRIS, despues: 3 })
  m.bloque(`Forman parte del documento ${d.numero}.`, { tam: 9, color: GRIS, despues: 12 })
  for (const c of d.anexos) textoClausula(m, c, c.titulo)
}

/** Franja, pie de cada página y marca de agua de borrador. Va al final, cuando ya se sabe cuántas páginas hay. */
function decorar(m: Maquetador, d: DocumentoMontado, meta: MetaPdf): void {
  const paginas = m.doc.getPages()
  paginas.forEach((pagina, i) => {
    franja(pagina)
    const pie = m.limpiar(`${d.numero} · versión ${meta.version} · ${d.propus.nombre || "Propus"}`)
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
  resumen(m, documento)
  importes(m, documento)
  clausulas(m, documento)
  notas(m, documento)
  firmas(m, documento, meta)
  anexos(m, documento)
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

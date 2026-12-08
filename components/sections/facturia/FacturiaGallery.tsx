import Image from "next/image"
import type { Lang } from "@/lib/i18n/idiomas"

interface Captura {
  pie: string
  alt: string
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  subtitulo: string
  documentos: string
  ventas: string
  finanzas: string
  detalle: Captura
  /** Mismo orden que SRC_DOCUMENTOS */
  capturasDocumentos: [Captura, Captura, Captura, Captura]
  /** Mismo orden que SRC_VENTAS */
  capturasVentas: [Captura, Captura, Captura]
  /** Mismo orden que SRC_FINANZAS */
  capturasFinanzas: [Captura, Captura, Captura, Captura, Captura]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "La plataforma por dentro",
    titulo: ["Así se ve ", "FacturIA"],
    subtitulo: "Capturas reales de la aplicación, con los datos de una empresa ficticia.",
    documentos: "Documentos",
    ventas: "Ventas",
    finanzas: "Finanzas",
    detalle: {
      pie: "La IA avisa cuando el total no cuadra",
      alt: "Revisión de una factura: el documento original junto a los datos leídos y un error porque el total no coincide con la base más el IVA",
    },
    capturasDocumentos: [
      {
        pie: "Panel de inicio: pendientes, resumen del mes y avisos",
        alt: "Panel de inicio con los documentos por revisar, ingresos, gastos, balance y avisos",
      },
      {
        pie: "Documentos con estado, revisión y confianza",
        alt: "Listado de documentos con su estado, nivel de revisión y porcentaje de confianza",
      },
      {
        pie: "Subida de varios archivos a la vez",
        alt: "Pantalla de subida con la zona para arrastrar archivos y los formatos admitidos",
      },
      {
        pie: "Compras y ventas ordenadas solas",
        alt: "Archivo con las carpetas Compras, Ventas, Mis carpetas y Sin clasificar",
      },
    ],
    capturasVentas: [
      {
        pie: "Tu factura en PDF, lista para enviar",
        alt: "Factura emitida en PDF con los botones para enviarla, rectificarla o descargarla",
      },
      {
        pie: "Crea una factura con los totales calculados",
        alt: "Formulario de nueva factura con dos conceptos, base imponible, IVA y total",
      },
      {
        pie: "Presupuestos con su estado",
        alt: "Listado de presupuestos con cliente, fecha, total y estado",
      },
    ],
    capturasFinanzas: [
      {
        pie: "Beneficio, margen e IVA del periodo",
        alt: "Métricas del año: beneficio, margen, evolución mensual e IVA repercutido y soportado",
      },
      {
        pie: "Evolución por trimestre y principales terceros",
        alt: "Gráfico de ingresos y gastos por trimestre junto a los principales clientes y proveedores",
      },
      {
        pie: "Movimientos con método y conciliación",
        alt: "Listado de movimientos con categoría, forma de pago, estado de conciliación e importe",
      },
      {
        pie: "Categorías de gasto e ingreso",
        alt: "Categorías agrupadas en gastos, ingresos, inversión y préstamos",
      },
      {
        pie: "Exporta a Excel, CSV o PDF con vista previa",
        alt: "Vista previa de exportación con totales, formato elegido y documentos aprobados",
      },
    ],
  },
  en: {
    etiqueta: "The platform inside",
    titulo: ["This is what ", "FacturIA looks like"],
    subtitulo: "Real screenshots of the app (in Spanish), with data from a made-up company.",
    documentos: "Documents",
    ventas: "Sales",
    finanzas: "Finances",
    detalle: {
      pie: "The AI warns you when the total doesn't add up",
      alt: "Invoice review: the original document next to the extracted data and an error because the total doesn't match the base plus VAT",
    },
    capturasDocumentos: [
      {
        pie: "Home panel: pending items, monthly summary and alerts",
        alt: "Home panel with documents to review, income, expenses, balance and alerts",
      },
      {
        pie: "Documents with status, review level and confidence",
        alt: "Document list with status, review level and confidence percentage",
      },
      {
        pie: "Upload several files at once",
        alt: "Upload screen with the drag and drop area and the accepted formats",
      },
      {
        pie: "Purchases and sales, filed automatically",
        alt: "Archive with the purchases, sales, own folders and unclassified folders",
      },
    ],
    capturasVentas: [
      {
        pie: "Your invoice as a PDF, ready to send",
        alt: "Issued invoice as a PDF with buttons to send, correct or download it",
      },
      {
        pie: "Create an invoice with the totals worked out",
        alt: "New invoice form with two lines, taxable base, VAT and total",
      },
      {
        pie: "Quotes and their status",
        alt: "List of quotes with customer, date, total and status",
      },
    ],
    capturasFinanzas: [
      {
        pie: "Profit, margin and VAT for the period",
        alt: "Yearly metrics: profit, margin, monthly trend and VAT charged and paid",
      },
      {
        pie: "Quarterly trend and top customers and suppliers",
        alt: "Chart of income and expenses by quarter next to the top customers and suppliers",
      },
      {
        pie: "Transactions with payment method and reconciliation",
        alt: "Transaction list with category, payment method, reconciliation status and amount",
      },
      {
        pie: "Expense and income categories",
        alt: "Categories grouped into expenses, income, investment and loans",
      },
      {
        pie: "Export to Excel, CSV or PDF with a preview",
        alt: "Export preview with totals, chosen format and approved documents",
      },
    ],
  },
}

// Las imágenes no dependen del idioma, solo su texto.
const SRC_DOCUMENTOS = ["dashboard", "documents", "subir", "archivo"]
const SRC_VENTAS = ["factura-emitida", "nueva-factura", "presupuestos"]
const SRC_FINANZAS = ["metrics", "graphics", "finance-movements", "finance-categories", "export"]

function Figura({
  nombre,
  pie,
  alt,
  sizes = "(min-width: 1024px) 42rem, (min-width: 640px) 50vw, 100vw",
  className = "lg:flex-1 lg:hover:flex-[2.5]",
}: { nombre: string; sizes?: string; className?: string } & Captura) {
  return (
    <figure
      className={`overflow-hidden rounded-2xl border border-white/8 bg-facturia-card/60 backdrop-blur-sm transition-all duration-500 ease-out hover:border-facturia/40 hover:shadow-xl hover:shadow-facturia/5 ${className}`}
    >
      {/* Barra del navegador */}
      <div className="flex items-center gap-1.5 border-b border-white/8 bg-facturia-bg px-4 py-3" aria-hidden>
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
      </div>

      <div className="relative aspect-16/10 bg-facturia-bg">
        <Image src={`/img/facturia/${nombre}.png`} alt={alt} fill sizes={sizes} className="object-cover object-top" />
      </div>

      <figcaption className="px-5 py-4 text-sm font-medium text-facturia-fg">{pie}</figcaption>
    </figure>
  )
}

/** Fila de capturas; en escritorio la que se señala se ensancha. */
function Fila({ nombres, capturas }: { nombres: string[]; capturas: Captura[] }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:flex lg:items-start">
      {capturas.map((c, i) => (
        <Figura key={nombres[i]} nombre={nombres[i]} {...c} />
      ))}
    </div>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-16 flex flex-col gap-6 first-of-type:mt-0">
      <h3 className="flex items-center gap-4 text-lg font-semibold text-facturia-fg">
        {titulo}
        <span className="h-px flex-1 bg-linear-to-r from-facturia/30 to-transparent" aria-hidden />
      </h3>
      {children}
    </div>
  )
}

export default function FacturiaGallery({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-facturia/30 bg-facturia/10 px-4 py-1.5 text-xs font-semibold text-facturia">
            {t.etiqueta}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {t.titulo[0]}
            <span className="bg-linear-to-r from-facturia to-facturia-dark bg-clip-text text-transparent">
              {t.titulo[1]}
            </span>
          </h2>
          <p className="mt-4 text-muted-foreground">{t.subtitulo}</p>
        </div>

        <div>
          <Bloque titulo={t.documentos}>
            <Figura
              nombre="detalle-factura"
              {...t.detalle}
              sizes="(min-width: 1024px) 56rem, 100vw"
              className="mx-auto w-full max-w-4xl"
            />
            <Fila nombres={SRC_DOCUMENTOS.slice(0, 2)} capturas={t.capturasDocumentos.slice(0, 2)} />
            <Fila nombres={SRC_DOCUMENTOS.slice(2)} capturas={t.capturasDocumentos.slice(2)} />
          </Bloque>

          <Bloque titulo={t.ventas}>
            <Fila nombres={SRC_VENTAS} capturas={t.capturasVentas} />
          </Bloque>

          <Bloque titulo={t.finanzas}>
            <Fila nombres={SRC_FINANZAS.slice(0, 2)} capturas={t.capturasFinanzas.slice(0, 2)} />
            <Fila nombres={SRC_FINANZAS.slice(2)} capturas={t.capturasFinanzas.slice(2)} />
          </Bloque>
        </div>
      </div>
    </section>
  )
}

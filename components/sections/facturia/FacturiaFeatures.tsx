import {
  ScanLineIcon,
  BadgeCheckIcon,
  FolderTreeIcon,
  ReceiptTextIcon,
  HistoryIcon,
  WalletIcon,
  BarChart3Icon,
  Building2Icon,
  FileDownIcon,
} from "lucide-react"
import type { Lang } from "@/lib/i18n/idiomas"

// Mismo orden que `funciones`.
const iconos = [
  ScanLineIcon,
  BadgeCheckIcon,
  FolderTreeIcon,
  ReceiptTextIcon,
  HistoryIcon,
  WalletIcon,
  BarChart3Icon,
  Building2Icon,
  FileDownIcon,
]

interface Funcion {
  title: string
  points: string[]
}

interface Textos {
  etiqueta: string
  titulo: [string, string]
  subtitulo: string
  funciones: Funcion[]
}

const textos: Record<Lang, Textos> = {
  es: {
    etiqueta: "Funcionalidades",
    titulo: ["Todo lo que necesitas para ", "reducir trabajo manual"],
    subtitulo:
      "Desde la foto de un ticket hasta la factura que envías a tu cliente, todo dentro de la aplicación.",
    funciones: [
      {
        title: "Captura inteligente de documentos",
        points: [
          "Arrastra archivos o haz una foto con el móvil: PDF, JPG, PNG, WEBP, GIF y HEIC, hasta 20 por subida (20 MB cada uno y PDF de 20 páginas).",
          "OCR e IA (Claude, de Anthropic) leen emisor, NIF/CIF, número, fecha, base, IVA, recargo, retención, total y líneas, y distinguen compra de venta.",
          "Comprueba que los importes cuadren, que el NIF/CIF/NIE sea válido, fechas y tipos de IVA poco habituales y documentos duplicados.",
        ],
      },
      {
        title: "Revisión y aprobación",
        points: [
          "El documento original junto a los datos: corrige, aprueba, rechaza, archiva o rectifica.",
          "Cada documento tiene un nivel de confianza y un nivel de revisión.",
          "Las incidencias te dicen qué mirar. La última palabra es tuya.",
        ],
      },
      {
        title: "Archivo ordenado solo",
        points: [
          "Carpetas automáticas: Compras o Ventas, año, trimestre, empresa y tipo.",
          "Crea además tus propias carpetas y subcarpetas.",
        ],
      },
      {
        title: "Facturas y presupuestos",
        points: [
          "Facturas, tickets, presupuestos, proformas y rectificativas con numeración correlativa, IVA, descuentos, recargo de equivalencia e IRPF.",
          "PDF con el logo de tu empresa y envío por email.",
          "Tu cliente acepta, rechaza o comenta el presupuesto desde un enlace, y lo conviertes en factura.",
        ],
      },
      {
        title: "Rectificaciones con histórico",
        points: [
          "Rectifica un documento sin perder las versiones anteriores.",
          "Cada documento guarda su historial.",
        ],
      },
      {
        title: "Movimientos financieros",
        points: [
          "Ingresos y gastos más allá de las facturas, con su forma de pago.",
          "Categorías de gasto e ingreso.",
          "Adjunta el recibo y marca el movimiento como conciliado.",
        ],
      },
      {
        title: "Dashboard de métricas",
        points: [
          "Ingresos, gastos, beneficio y margen por periodo.",
          "IVA repercutido, soportado y saldo.",
          "Evolución por trimestre y principales terceros.",
        ],
      },
      {
        title: "Proveedores y clientes",
        points: [
          "Se crean solos a partir de tus documentos.",
          "Sin duplicados.",
        ],
      },
      {
        title: "Exportaciones profesionales",
        points: [
          "Exporta los documentos aprobados a Excel, CSV y PDF.",
          "Vista previa antes de exportar.",
        ],
      },
    ],
  },
  en: {
    etiqueta: "Features",
    titulo: ["Everything you need to ", "cut manual work"],
    subtitulo:
      "From the photo of a receipt to the invoice you send your customer, all inside the app.",
    funciones: [
      {
        title: "Smart document capture",
        points: [
          "Drag and drop files or take a photo with your phone: PDF, JPG, PNG, WEBP, GIF and HEIC, up to 20 per upload (20 MB each, PDFs up to 20 pages).",
          "OCR and AI (Claude, by Anthropic) read issuer, tax ID, number, date, base, VAT, surcharge, withholding, total and lines, and tell purchases from sales.",
          "It checks that the amounts add up, that the NIF/CIF/NIE is valid, unusual dates and VAT rates, and duplicate documents.",
        ],
      },
      {
        title: "Review and approval",
        points: [
          "The original document next to the data: correct, approve, reject, archive or issue a correction.",
          "Every document has a confidence level and a review level.",
          "Flagged issues tell you what to look at. You have the final say.",
        ],
      },
      {
        title: "Filing that does itself",
        points: [
          "Automatic folders: purchases or sales, year, quarter, company and type.",
          "Add your own folders and subfolders too.",
        ],
      },
      {
        title: "Invoices and quotes",
        points: [
          "Invoices, receipts, quotes, pro formas and corrective invoices with sequential numbering, VAT, discounts, equivalence surcharge and IRPF withholding.",
          "PDF with your company logo, sent by email.",
          "Your customer accepts, rejects or comments on a quote from a link, and you turn it into an invoice.",
        ],
      },
      {
        title: "Corrections with history",
        points: [
          "Correct a document without losing earlier versions.",
          "Every document keeps its history.",
        ],
      },
      {
        title: "Financial transactions",
        points: [
          "Income and expenses beyond invoices, each with its payment method.",
          "Expense and income categories.",
          "Attach the receipt and mark the transaction as reconciled.",
        ],
      },
      {
        title: "Metrics dashboard",
        points: [
          "Income, expenses, profit and margin by period.",
          "VAT charged, VAT paid and balance.",
          "Quarterly trend and top customers and suppliers.",
        ],
      },
      {
        title: "Suppliers and customers",
        points: [
          "Created automatically from your documents.",
          "No duplicates.",
        ],
      },
      {
        title: "Professional exports",
        points: [
          "Export approved documents to Excel, CSV and PDF.",
          "Preview before exporting.",
        ],
      },
    ],
  },
}

export default function FacturiaFeatures({ lang = "es" }: { lang?: Lang }) {
  const t = textos[lang]

  return (
    <section id="funcionalidades" className="py-20 md:py-28">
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

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {t.funciones.map((f, i) => {
            const Icon = iconos[i]
            return (
              <div
                key={i}
                className="flex flex-col gap-4 rounded-2xl border border-white/8 bg-facturia-card/60 p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-facturia/40 hover:shadow-xl hover:shadow-facturia/5"
              >
                <div className="flex size-11 items-center justify-center rounded-xl bg-facturia/12">
                  <Icon className="size-5 text-facturia" />
                </div>
                <h3 className="text-base font-semibold leading-tight text-facturia-fg">
                  {f.title}
                </h3>
                <ul className="flex flex-col gap-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-2 text-sm leading-snug text-slate-400">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-facturia" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

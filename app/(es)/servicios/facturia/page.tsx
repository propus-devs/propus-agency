import type { Metadata } from "next"
import FacturiaPage from "@/components/pages/FacturiaPage"
import { alternas, ruta } from "@/lib/i18n/idiomas"

export const metadata: Metadata = {
  title: "FacturIA — Gestión inteligente de facturas con IA",
  description:
    "Sube tus facturas: la IA las lee y comprueba, tú apruebas y quedan archivadas, medidas y exportables. Emite además facturas y presupuestos.",
  alternates: {
    canonical: ruta("facturia", "es"),
    languages: alternas("facturia"),
  },
  openGraph: {
    title: "FacturIA — Gestión inteligente de facturas con IA",
    description:
      "Tus facturas, sin teclear. Lectura con OCR e IA, revisión, archivo, métricas y emisión de facturas.",
    type: "website",
    locale: "es_ES",
  },
}

export default function FacturiaEsPage() {
  return <FacturiaPage lang="es" />
}

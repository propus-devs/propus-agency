import type { Metadata } from "next"
import FacturiaPage from "@/components/pages/FacturiaPage"
import { alternas, ruta } from "@/lib/i18n/idiomas"

export const metadata: Metadata = {
  title: "FacturIA — Smart invoice management with AI",
  description:
    "Upload your invoices: the AI reads and checks them, you approve, and they are filed, measured and ready to export. Issue invoices and quotes too.",
  alternates: {
    canonical: ruta("facturia", "en"),
    languages: alternas("facturia"),
  },
  openGraph: {
    title: "FacturIA — Smart invoice management with AI",
    description:
      "Your invoices, no typing. OCR and AI reading, review, filing, metrics and invoicing.",
    type: "website",
    locale: "en_US",
  },
}

export default function FacturiaEnPage() {
  return <FacturiaPage lang="en" />
}

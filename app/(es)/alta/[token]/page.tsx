import type { Metadata } from "next"
import FormularioAlta from "@/components/alta/FormularioAlta"
import Footer from "@/components/layout/Footer"
import Navbar from "@/components/layout/Navbar"
import FondoMalla from "@/components/ui/fondo-malla"
import { DIAS_REVISION } from "@/lib/clientes/altas"
import { estadoEnlace, type EstadoEnlace } from "@/lib/clientes/altas-repo"
import { hayBaseDeDatos } from "@/lib/db"
import { contact } from "@/lib/site"
import { viewportClaro } from "@/lib/tema-claro"
import { enviarAltaAccion } from "./actions"

// Cada visita comprueba el enlace en la base: nada de esta página se guarda ni se prerenderiza.
export const dynamic = "force-dynamic"

export const viewport = viewportClaro

export const metadata: Metadata = {
  title: "Tus datos para el contrato",
  description: "Formulario personal para dar de alta tus datos de facturación en Propus.",
  robots: { index: false, follow: false, nocache: true },
}

async function comprobar(token: string): Promise<EstadoEnlace | "error"> {
  if (!hayBaseDeDatos()) return "error"
  try {
    return await estadoEnlace(token)
  } catch (error) {
    console.error("[alta] no se pudo comprobar un enlace:", error instanceof Error ? error.name : "error")
    return "error"
  }
}

const AVISOS: Record<Exclude<EstadoEnlace, "abierto"> | "error", { titulo: string; texto: string }> = {
  usado: {
    titulo: "Ya tenemos tus datos",
    texto: "Este enlace ya se usó. Si necesitas corregir algo, escríbenos y lo cambiamos nosotros.",
  },
  "no-valido": {
    titulo: "Este enlace no sirve",
    texto: "Puede que haya caducado (duran 7 días) o que esté incompleto. Pide uno nuevo a quien te lo envió.",
  },
  error: {
    titulo: "No podemos abrir el formulario ahora",
    texto: "Inténtalo de nuevo en unos minutos.",
  },
}

/** Alta de un cliente desde su enlace personal (solo en español: los clientes, de momento, lo son). */
export default async function AltaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const estado = await comprobar(token)
  const aviso = estado === "abierto" ? null : AVISOS[estado]

  return (
    <>
      <FondoMalla />
      <Navbar lang="es" />
      <main className="relative z-10">
        <section className="px-4 pt-28 pb-20 md:pt-36 md:pb-28">
          <div className="mx-auto max-w-3xl">
            <header className="mb-10 text-center">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-card/60 px-3.5 py-1 font-mono text-xs tracking-[0.14em] text-primary uppercase">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                Alta de cliente
              </p>
              <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                Tus datos para el{" "}
                <span className="bg-linear-to-r from-brand-sky to-brand-emerald bg-clip-text text-transparent">
                  contrato
                </span>
              </h1>
              {aviso ? null : (
                <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
                  Rellénalos una vez y los usaremos en tu presupuesto, tu contrato y tus facturas. Son unos minutos.
                  Este enlace es personal: no lo compartas.
                </p>
              )}
            </header>

            {aviso ? (
              <div role="status" className="vidrio mx-auto max-w-xl space-y-3 rounded-2xl border p-6 text-center sm:p-8">
                <p className="text-xl font-semibold">{aviso.titulo}</p>
                <p className="text-muted-foreground">
                  {aviso.texto} Nuestro correo:{" "}
                  <a href={contact.emailHref} className="underline underline-offset-2">
                    {contact.email}
                  </a>
                  .
                </p>
              </div>
            ) : (
              <>
                <FormularioAlta accion={enviarAltaAccion} token={token} />
                <p className="mt-4 text-center text-xs text-muted-foreground">
                  Si al final no trabajamos juntos, tus datos se borran a los {DIAS_REVISION} días.
                </p>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer lang="es" />
    </>
  )
}

"use client"

import { useActionState, useState } from "react"
import { Check, Copy } from "lucide-react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import { claseAyuda, claseEtiquetaBloque, claseTextarea } from "@/components/admin/campos"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ENLACE_INICIAL, type EstadoEnlaceNuevo } from "@/lib/clientes/estado"

type Accion = (anterior: EstadoEnlaceNuevo, datos: FormData) => Promise<EstadoEnlaceNuevo>

const FECHA = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
})

function BotonCopiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto)
          setCopiado(true)
          setTimeout(() => setCopiado(false), 2000)
        } catch {
          // Sin permiso para el portapapeles: se copia a mano del recuadro.
        }
      }}
    >
      {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copiado ? "Copiado" : etiqueta}
    </Button>
  )
}

/**
 * Crea un enlace de alta para un cliente. El enlace solo se enseña aquí, justo después de
 * crearlo: en la base no se guarda en claro y no se puede volver a ver.
 */
export default function FormularioEnlaceAlta({ accion }: { accion: Accion }) {
  const [estado, ejecutar] = useActionState(accion, ENLACE_INICIAL)
  const caduca = estado.caducaEn ? FECHA.format(new Date(estado.caducaEn)) : ""
  const mensaje = estado.enlace
    ? `Hola. Para preparar tu presupuesto o tu contrato necesitamos tus datos de facturación. Puedes rellenarlos aquí en unos minutos: ${estado.enlace}\nEl enlace es personal y caduca el ${caduca}.`
    : ""

  return (
    <div className="space-y-4">
      <form key={estado.intento} action={ejecutar} className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor="nota" className={claseEtiquetaBloque}>
            Para quién (opcional, sólo lo veis vosotros)
          </label>
          <Input id="nota" name="nota" maxLength={80} placeholder="Casa El Pinar, por WhatsApp" className="min-w-56" />
        </div>
        <CampoAutor id="autor-enlace" />
        <BotonEnviar pendiente="Creando…">Crear enlace</BotonEnviar>
      </form>

      <Aviso error={estado.error} />

      {estado.enlace ? (
        <div role="status" className="space-y-3 rounded-lg border border-brand-emerald/40 bg-brand-emerald/10 p-4">
          <p className="text-sm font-medium">
            Enlace creado{estado.nota ? ` para «${estado.nota}»` : ""}. Cópialo ahora: por seguridad no se guarda y no
            se podrá volver a ver.
          </p>
          <p className="font-mono text-sm break-all">{estado.enlace}</p>
          <p className={claseAyuda}>Sirve una sola vez y caduca el {caduca}.</p>
          <label htmlFor="mensaje-enlace" className="sr-only">
            Mensaje para el cliente
          </label>
          <textarea id="mensaje-enlace" readOnly value={mensaje} rows={3} className={claseTextarea} />
          <div className="flex flex-wrap gap-2">
            <BotonCopiar texto={estado.enlace} etiqueta="Copiar enlace" />
            <BotonCopiar texto={mensaje} etiqueta="Copiar mensaje" />
          </div>
        </div>
      ) : null}
    </div>
  )
}

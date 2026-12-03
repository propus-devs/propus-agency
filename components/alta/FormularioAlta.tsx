"use client"

import { useActionState, useState } from "react"
import { useFormStatus } from "react-dom"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ALTA_PUBLICA_INICIAL, type EstadoAltaPublica } from "@/lib/clientes/estado"
import type { ValoresAlta } from "@/lib/clientes/altas"
import { contact } from "@/lib/site"

type Accion = (anterior: EstadoAltaPublica, datos: FormData) => Promise<EstadoAltaPublica>

const claseEtiqueta = "block text-sm font-medium"
const claseAyuda = "text-xs text-muted-foreground"
const claseSelect =
  "h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

const ERRORES: Record<string, string> = {
  "cliente-tipo": "Elige si eres una empresa o un autónomo.",
  "cliente-nombre": "Falta el nombre fiscal (el que figura en tu NIF).",
  "cliente-nif": "Falta el NIF o CIF.",
  "cliente-nif-invalido": "El NIF o CIF no es correcto: revisa la letra o el último dígito.",
  "cliente-email": "El correo no parece válido.",
  "cliente-telefono": "El teléfono no parece válido.",
  "cliente-sin-actividad":
    "Marca la casilla de actividad profesional: Propus sólo trabaja con empresas y autónomos.",
  "cliente-sin-dato-actividad":
    "Como autónomo, indica un dato que respalde tu actividad (alta en el RETA o en el IAE, número de colegiado, registro turístico…).",
  "cliente-largo": "Algún campo es demasiado largo.",
  "alta-enlace": "Este enlace ya no sirve: ya se usó o ha caducado. Pide uno nuevo a quien te lo envió.",
  "alta-limite": `Demasiados intentos en poco tiempo. Espera un rato o escríbenos a ${contact.email}.`,
  servidor: "No hemos podido guardar tus datos. Inténtalo de nuevo en unos minutos.",
}

function Campo({
  nombre,
  etiqueta,
  valor,
  ayuda,
  ancho,
  ...resto
}: {
  nombre: string
  etiqueta: string
  valor: string
  ayuda?: string
  ancho?: boolean
} & Omit<React.ComponentProps<typeof Input>, "name" | "defaultValue" | "id">) {
  return (
    <div className={ancho ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
      <label htmlFor={nombre} className={claseEtiqueta}>
        {etiqueta}
      </label>
      <Input id={nombre} name={nombre} defaultValue={valor} {...resto} />
      {ayuda ? <p className={claseAyuda}>{ayuda}</p> : null}
    </div>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-base font-semibold">{titulo}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function BotonEnviar() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? "Enviando…" : "Enviar mis datos"}
    </Button>
  )
}

function Campos({ v, token }: { v: ValoresAlta; token: string }) {
  const [tipo, setTipo] = useState(v.tipo_persona || "sociedad")
  const autonomo = tipo === "persona_fisica"

  return (
    <>
      <input type="hidden" name="token" value={token} />

      <Grupo titulo="Datos fiscales">
        <div className="space-y-1.5">
          <label htmlFor="tipo_persona" className={claseEtiqueta}>
            ¿Eres empresa o autónomo?
          </label>
          <select
            id="tipo_persona"
            name="tipo_persona"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className={claseSelect}
            required
          >
            <option value="sociedad">Empresa (S.L., S.A., comunidad de bienes…)</option>
            <option value="persona_fisica">Autónomo (persona física)</option>
          </select>
        </div>
        <Campo
          nombre="nif"
          etiqueta="NIF o CIF"
          valor={v.nif ?? ""}
          required
          maxLength={20}
          autoComplete="off"
          ayuda="Comprobamos la letra o el dígito de control."
        />
        <Campo
          nombre="nombre_fiscal"
          etiqueta={autonomo ? "Nombre y apellidos" : "Razón social"}
          valor={v.nombre_fiscal ?? ""}
          required
          maxLength={200}
          ancho
          autoComplete={autonomo ? "name" : "organization"}
          ayuda="Tal como figura en tu NIF: es el que irá en el contrato y en las facturas."
        />
        <Campo
          nombre="nombre_comercial"
          etiqueta="Nombre comercial (si usas otro)"
          valor={v.nombre_comercial ?? ""}
          maxLength={200}
          ancho
          placeholder="Por ejemplo, el nombre de tu alojamiento o de tu clínica"
        />
      </Grupo>

      <Grupo titulo="Domicilio fiscal">
        <Campo
          nombre="direccion"
          etiqueta="Dirección"
          valor={v.direccion ?? ""}
          maxLength={200}
          ancho
          autoComplete="street-address"
        />
        <Campo
          nombre="codigo_postal"
          etiqueta="Código postal"
          valor={v.codigo_postal ?? ""}
          maxLength={20}
          autoComplete="postal-code"
        />
        <Campo
          nombre="municipio"
          etiqueta="Municipio"
          valor={v.municipio ?? ""}
          maxLength={80}
          autoComplete="address-level2"
        />
        <Campo
          nombre="provincia"
          etiqueta="Provincia"
          valor={v.provincia ?? ""}
          maxLength={80}
          autoComplete="address-level1"
        />
        <Campo
          nombre="pais"
          etiqueta="País"
          valor={v.pais ?? "España"}
          maxLength={80}
          autoComplete="country-name"
        />
      </Grupo>

      <Grupo titulo="Contacto y firma">
        <Campo nombre="email" etiqueta="Correo" type="email" valor={v.email ?? ""} maxLength={200} autoComplete="email" />
        <Campo nombre="telefono" etiqueta="Teléfono" type="tel" valor={v.telefono ?? ""} maxLength={40} autoComplete="tel" />
        <Campo
          nombre="representante"
          etiqueta="Quién firma el contrato"
          valor={v.representante ?? ""}
          maxLength={200}
          ayuda={autonomo ? "Si firmas tú, pon tu nombre." : "Nombre y apellidos de quien firma por la empresa."}
        />
        <Campo
          nombre="cargo_representante"
          etiqueta={autonomo ? "Cargo (puedes dejarlo vacío)" : "Cargo"}
          valor={v.cargo_representante ?? ""}
          maxLength={80}
          placeholder="Administrador, apoderado…"
        />
      </Grupo>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-base font-semibold">Actividad profesional</legend>
        <div className="flex items-start gap-3">
          <input
            id="actividad_economica"
            name="actividad_economica"
            type="checkbox"
            defaultChecked={(v.actividad_economica ?? "") === "on"}
            required
            className="mt-1 size-4 accent-primary"
          />
          <label htmlFor="actividad_economica" className="space-y-0.5 text-sm">
            <span className="block font-medium">Contrato para mi actividad profesional o empresarial</span>
            <span className={`${claseAyuda} block`}>
              Propus sólo trabaja con empresas y autónomos, no con particulares. Una casa rural que alquilas de forma
              habitual cuenta como actividad.
            </span>
          </label>
        </div>
        <Campo
          nombre="dato_actividad"
          etiqueta={autonomo ? "Dato que lo respalda (obligatorio)" : "Dato que lo respalda (opcional)"}
          valor={v.dato_actividad ?? ""}
          maxLength={200}
          required={autonomo}
          ayuda="Alta en el RETA o en el IAE, número de colegiado, número de registro turístico…"
        />
      </fieldset>
    </>
  )
}

/** Información de protección de datos (RGPD art. 13), en el propio formulario. */
function InfoPrivacidad() {
  return (
    <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
      <p className="text-sm font-medium text-foreground">Protección de datos</p>
      <p>
        <strong className="text-foreground">Responsable:</strong> Iberium Group LLC (Propus).{" "}
        <strong className="text-foreground">Para qué:</strong> preparar tu presupuesto o tu contrato y facturarte.{" "}
        <strong className="text-foreground">Base legal:</strong> lo pides tú antes de contratar y, después, la ejecución
        del contrato (art. 6.1.b RGPD).{" "}
        <strong className="text-foreground">Cuánto tiempo:</strong> si no llegas a ser cliente, se borran a los 30 días;
        si lo eres, mientras dure la relación y, después, los plazos que marca la ley.{" "}
        <strong className="text-foreground">Quién más los ve:</strong> nadie fuera de Propus, salvo los proveedores que
        alojan la web y la base de datos.{" "}
        <strong className="text-foreground">Tus derechos:</strong> acceso, rectificación, supresión, oposición,
        limitación y portabilidad, escribiendo a{" "}
        <a href={contact.emailHref} className="underline underline-offset-2 hover:text-foreground">
          {contact.email}
        </a>
        .
      </p>
      <p>
        Más información en la{" "}
        <Link href="/legal/privacidad" className="underline underline-offset-2 hover:text-foreground">
          política de privacidad
        </Link>
        .
      </p>
    </div>
  )
}

/** Formulario público de alta. Si el servidor rechaza algo, vuelve con lo escrito y el aviso. */
export default function FormularioAlta({ accion, token }: { accion: Accion; token: string }) {
  const [estado, ejecutar] = useActionState(accion, ALTA_PUBLICA_INICIAL)

  if (estado.hecho) {
    return (
      <div role="status" className="vidrio space-y-3 rounded-2xl border p-6 text-center sm:p-10">
        <CheckCircle2 aria-hidden className="mx-auto size-10 text-brand-emerald" />
        <p className="text-xl font-semibold">¡Listo, gracias!</p>
        <p className="text-muted-foreground">
          Hemos recibido tus datos. Los revisaremos y te enviaremos el presupuesto o el contrato. Si ves algún error,
          escríbenos a{" "}
          <a href={contact.emailHref} className="underline underline-offset-2">
            {contact.email}
          </a>
          .
        </p>
      </div>
    )
  }

  const error = estado.error ? (ERRORES[estado.error] ?? ERRORES.servidor) : null

  return (
    <form key={estado.intento} action={ejecutar} className="vidrio space-y-8 rounded-2xl border p-5 sm:p-8">
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Campos v={estado.valores ?? {}} token={token} />
      <InfoPrivacidad />
      <div className="flex justify-end">
        <BotonEnviar />
      </div>
    </form>
  )
}

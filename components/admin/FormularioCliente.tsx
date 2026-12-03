"use client"

import { useActionState, useState } from "react"
import Aviso from "@/components/admin/Aviso"
import BotonEnviar from "@/components/admin/BotonEnviar"
import CampoAutor from "@/components/admin/CampoAutor"
import { claseAyuda, claseEtiquetaBloque, claseSelect, claseTextarea } from "@/components/admin/campos"
import { Input } from "@/components/ui/input"
import { ESTADO_INICIAL, type EstadoCliente } from "@/lib/clientes/estado"
import { NOMBRE_TIPO_PERSONA, TIPOS_PERSONA, type ValoresCliente } from "@/lib/clientes/validacion"

type Accion = (anterior: EstadoCliente, datos: FormData) => Promise<EstadoCliente>

/** Un campo de texto con su etiqueta; `ancho` lo hace ocupar toda la fila. */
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
      <label htmlFor={nombre} className={claseEtiquetaBloque}>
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
      <legend className="font-heading text-base font-medium">{titulo}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

/** Los campos, aparte del formulario para que su estado se reinicie con cada respuesta del servidor. */
function Campos({ v, textoBoton }: { v: ValoresCliente; textoBoton: string }) {
  const [tipo, setTipo] = useState(v.tipo_persona ?? "sociedad")
  const esPersonaFisica = tipo === "persona_fisica"

  return (
    <>
      <Grupo titulo="Datos fiscales">
        <div className="space-y-1.5">
          <label htmlFor="tipo_persona" className={claseEtiquetaBloque}>
            Tipo de cliente
          </label>
          <select
            id="tipo_persona"
            name="tipo_persona"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className={claseSelect}
            required
          >
            {TIPOS_PERSONA.map((t) => (
              <option key={t} value={t}>
                {NOMBRE_TIPO_PERSONA[t]}
              </option>
            ))}
          </select>
        </div>
        <Campo
          nombre="nif"
          etiqueta="NIF o CIF"
          valor={v.nif ?? ""}
          required
          maxLength={20}
          autoComplete="off"
          ayuda="Se comprueba la letra o el dígito de control."
        />
        <Campo
          nombre="nombre_fiscal"
          etiqueta="Nombre fiscal"
          valor={v.nombre_fiscal ?? ""}
          required
          maxLength={200}
          ancho
          ayuda="Tal como figura en su NIF o en el Registro: es el que irá en el contrato."
        />
        <Campo
          nombre="nombre_comercial"
          etiqueta="Nombre comercial (si es otro)"
          valor={v.nombre_comercial ?? ""}
          maxLength={200}
          ancho
        />
      </Grupo>

      <Grupo titulo="Domicilio">
        <Campo nombre="direccion" etiqueta="Dirección" valor={v.direccion ?? ""} maxLength={200} ancho />
        <Campo nombre="codigo_postal" etiqueta="Código postal" valor={v.codigo_postal ?? ""} maxLength={20} />
        <Campo nombre="municipio" etiqueta="Municipio" valor={v.municipio ?? ""} maxLength={80} />
        <Campo nombre="provincia" etiqueta="Provincia" valor={v.provincia ?? ""} maxLength={80} />
        <Campo
          nombre="pais"
          etiqueta="País"
          valor={v.pais ?? "España"}
          maxLength={80}
          ayuda="Si no es España no se comprueba el NIF."
        />
      </Grupo>

      <Grupo titulo="Contacto y representante">
        <Campo nombre="email" etiqueta="Correo" type="email" valor={v.email ?? ""} maxLength={200} />
        <Campo nombre="telefono" etiqueta="Teléfono" type="tel" valor={v.telefono ?? ""} maxLength={40} />
        <Campo
          nombre="representante"
          etiqueta="Quién firma por el cliente"
          valor={v.representante ?? ""}
          maxLength={200}
        />
        <Campo
          nombre="cargo_representante"
          etiqueta="Cargo"
          valor={v.cargo_representante ?? ""}
          maxLength={80}
          placeholder="Administrador, apoderado…"
        />
      </Grupo>

      <fieldset className="space-y-4">
        <legend className="font-heading text-base font-medium">Actividad profesional</legend>
        <div className="flex items-start gap-3">
          <input
            id="actividad_economica"
            name="actividad_economica"
            type="checkbox"
            defaultChecked={(v.actividad_economica ?? "") === "on"}
            className="mt-1 size-4 accent-primary"
          />
          <label htmlFor="actividad_economica" className="space-y-0.5 text-sm">
            <span className="block font-medium">
              El cliente contrata para su actividad profesional o empresarial
            </span>
            <span className={`${claseAyuda} block`}>
              Propus sólo contrata con empresas y autónomos, no con consumidores. Una casa rural que se
              alquila de forma habitual cuenta como actividad. Sin esta marca no se puede guardar.
            </span>
          </label>
        </div>
        <Campo
          nombre="dato_actividad"
          etiqueta={
            esPersonaFisica
              ? "Dato que respalda su actividad (obligatorio)"
              : "Dato que respalda su actividad (opcional)"
          }
          valor={v.dato_actividad ?? ""}
          maxLength={200}
          required={esPersonaFisica}
          ayuda="Alta de autónomo (RETA o IAE), número de colegiado, registro turístico…"
        />
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-heading text-base font-medium">Notas internas</legend>
        <label htmlFor="notas" className="sr-only">
          Notas internas
        </label>
        <textarea
          id="notas"
          name="notas"
          defaultValue={v.notas ?? ""}
          maxLength={2000}
          className={claseTextarea}
          placeholder="Sólo las ves tú y tu socio. Nada que no deba estar en una ficha de cliente."
        />
      </fieldset>

      <div className="flex flex-wrap items-end gap-4 border-t border-border/60 pt-5">
        <CampoAutor valor={v.hecho_por ?? ""} />
        <BotonEnviar>{textoBoton}</BotonEnviar>
      </div>
    </>
  )
}

/**
 * Formulario de alta y de edición de un cliente. Si el servidor rechaza algo
 * devuelve lo escrito, y aquí se vuelve a pintar tal cual con el aviso.
 */
export default function FormularioCliente({
  accion,
  inicial,
  id,
  altaId,
  textoBoton,
}: {
  accion: Accion
  /** Valores con los que arranca (ficha de un cliente guardado, o lo que rellenó en su alta). */
  inicial?: ValoresCliente
  /** Solo al editar: el cliente que se guarda. */
  id?: string
  /** Solo al revisar un alta por enlace: la que se convierte en cliente. */
  altaId?: string
  textoBoton: string
}) {
  const [estado, ejecutar] = useActionState(accion, ESTADO_INICIAL)
  const valores = estado.valores ?? inicial ?? { actividad_economica: "" }

  return (
    <form key={estado.intento} action={ejecutar} className="vidrio space-y-6 rounded-xl border p-5 sm:p-6">
      <Aviso error={estado.error} />
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {altaId ? <input type="hidden" name="alta_id" value={altaId} /> : null}
      <Campos v={valores} textoBoton={textoBoton} />
    </form>
  )
}

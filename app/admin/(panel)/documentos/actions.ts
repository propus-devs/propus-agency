"use server"

import { redirect } from "next/navigation"
import { exigirAdmin } from "@/lib/admin/sesion"
import { guardarArchivo } from "@/lib/archivos/repo"
import { obtenerCliente } from "@/lib/clientes/repo"
import { leerAutor } from "@/lib/clientes/validacion"
import { ofrecibles } from "@/lib/clausulas/repo"
import { partidasDePlan, plantillaSerie } from "@/lib/documentos/catalogo"
import type { EstadoEditor } from "@/lib/documentos/estado"
import { leerContenido, montarDocumento } from "@/lib/documentos/montaje"
import type { RespuestaIA } from "@/lib/ia/estado"
import { pedirTexto } from "@/lib/ia/llamada"
import { crearLimitador } from "@/lib/ia/limite"
import {
  CLIENTE_ANONIMO,
  MAX_INDICACIONES,
  PROPUS_ANONIMO,
  construirPeticion,
  limpiarContenido,
  limpiarParaIA,
  type TareaIA,
} from "@/lib/ia/minimo"
import {
  NOMBRE_SERVICIO,
  NOMBRE_TIPO,
  esEstado,
  esServicio,
  esTipo,
  eurosACentimos,
  sumarAFecha,
  type ClausulaElegida,
} from "@/lib/documentos/modelo"
import { generarPdf } from "@/lib/documentos/pdf"
import {
  cambiarEstado,
  crearDesde,
  crearDocumento,
  guardarPlantilla,
  type ContenidoPlantilla,
  guardarVersion,
  listarPlantillas,
  obtenerDocumento,
  obtenerVersion,
} from "@/lib/documentos/repo"
import { clausulasParaEditor, evaluarDocumento } from "@/lib/documentos/servicio"
import { claveDiaMadrid } from "@/lib/reservas/huecos"
import { esUuid, type Leer } from "@/lib/reservas/validacion"

/**
 * Acciones de los documentos. Cada una empieza por `exigirAdmin()`. El guardado
 * del editor devuelve el error y todo lo escrito (un contrato a medias no se
 * pierde); las demás siguen la norma del admin: terminan en redirect con
 * ?ok=… o ?error=…
 */

function lector(datos: FormData): Leer {
  return (campo) => {
    const valor = datos.get(campo)
    return typeof valor === "string" ? valor.replace(/\r\n/g, "\n").trim() : ""
  }
}

/** Todo lo que había en el formulario, para volver a pintarlo tal cual. */
function todoLoEscrito(datos: FormData): Record<string, string> {
  const valores: Record<string, string> = {}
  for (const [clave, valor] of datos.entries()) if (typeof valor === "string") valores[clave] = valor
  return valores
}

function fallo(anterior: EstadoEditor, error: string, datos: FormData): EstadoEditor {
  return { error, valores: todoLoEscrito(datos), intento: anterior.intento + 1 }
}

// ── Crear ──────────────────────────────────────────────────────────────────

export async function crearDocumentoAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const clienteId = leer("cliente_id")
  const volver = `/admin/documentos/nuevo${esUuid(clienteId) ? `?cliente=${clienteId}` : ""}`
  const conError = (e: string) => `${volver}${volver.includes("?") ? "&" : "?"}error=${e}`

  let tipo = leer("tipo")
  let servicio = leer("servicio")
  // Una plantilla de serie ya dice de qué tipo y servicio es: manda sobre lo elegido.
  const serieElegida = leer("plantilla_id").startsWith("serie:")
    ? plantillaSerie(leer("plantilla_id").slice("serie:".length))
    : null
  if (serieElegida) {
    tipo = serieElegida.tipo
    servicio = serieElegida.servicio
  }

  // Plan de RuralProp elegido a mano: un alta, una cuota y extras, mezclables entre planes, con un
  // precio propio opcional para el alta y la cuota (el precio de lista no es rígido). Si se elige
  // algo, el documento es de RuralProp y estas partidas mandan sobre las de la plantilla.
  const importe = (campo: string): number | null | undefined => {
    const texto = leer(campo)
    return texto === "" ? undefined : eurosACentimos(texto)
  }
  const precioAlta = importe("rp_alta_precio")
  const precioCuota = importe("rp_cuota_precio")
  if (precioAlta === null || precioCuota === null) redirect(conError("plan-precio"))
  const plan = partidasDePlan({
    alta: leer("rp_alta"),
    cuota: leer("rp_cuota"),
    extras: datos.getAll("rp_extra").filter((x): x is string => typeof x === "string" && x !== ""),
    precioAltaCent: precioAlta,
    precioCuotaCent: precioCuota,
  })
  if (!plan.ok) redirect(conError(plan.error))
  if (plan.partidas.length > 0) servicio = "ruralprop"

  if (!esUuid(clienteId) || !esTipo(tipo) || !esServicio(servicio)) redirect(conError("doc-datos"))
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(conError("hecho-por"))
  const titulo = leer("titulo").slice(0, 200) || `${NOMBRE_TIPO[tipo]} ${NOMBRE_SERVICIO[servicio]}`

  // Con plantilla, se parte de la versión que se ofrece hoy de cada código (la validada o, si
  // aún no hay, su borrador) y de lo que la plantilla rellena de entrada. Una plantilla puede ser
  // de la base (uuid) o de serie (`serie:<id>`, definidas en lib/documentos/catalogo.ts).
  let clausulas: ClausulaElegida[] = []
  let inicial: Partial<ContenidoPlantilla> | undefined
  const plantillaId = leer("plantilla_id")
  let resultado
  try {
    let codigos: string[] = []
    if (esUuid(plantillaId)) {
      const plantilla = (await listarPlantillas()).find((p) => p.id === plantillaId)
      if (plantilla) {
        codigos = plantilla.codigos
        inicial = plantilla.contenido
      }
    } else if (serieElegida) {
      codigos = serieElegida.codigos
      inicial = serieElegida.contenido
    }
    if (codigos.length > 0) {
      const actuales = await ofrecibles()
      clausulas = codigos.flatMap((codigo) => {
        const c = actuales.find((x) => x.codigo === codigo)
        return c ? [{ id: c.id, codigo: c.codigo, version: c.version }] : []
      })
    }
    // El plan elegido a mano manda sobre las partidas de la plantilla; el resto de la plantilla (variables, IVA) se queda.
    if (plan.partidas.length > 0) inicial = { ...(inicial ?? {}), partidas: plan.partidas }
    const hoy = claveDiaMadrid(new Date())
    resultado = await crearDocumento(
      { clienteId, tipo, servicio, titulo, clausulas, hoy, anio: Number(hoy.slice(0, 4)), inicial },
      autor
    )
  } catch (error) {
    console.error("[admin] no se pudo crear el documento:", error)
    redirect(conError("servidor"))
  }
  if (!resultado.ok) redirect(conError(resultado.error))
  redirect(`/admin/documentos/${resultado.id}?ok=documento-creado`)
}

// ── Editar (nueva versión) ─────────────────────────────────────────────────

export async function guardarDocumentoAccion(anterior: EstadoEditor, datos: FormData): Promise<EstadoEditor> {
  await exigirAdmin()
  const leer = lector(datos)

  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/documentos?error=doc-no-encontrado")
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) return fallo(anterior, "hecho-por", datos)
  const versionBase = /^\d{1,6}$/.test(leer("version_base")) ? Number(leer("version_base")) : 0
  const nota = leer("nota_cambio").slice(0, 200)

  let resultado
  try {
    const documento = await obtenerDocumento(id)
    if (!documento) redirect("/admin/documentos?error=doc-no-encontrado")
    if (documento.estado !== "borrador") return fallo(anterior, "doc-no-editable", datos)
    const version = await obtenerVersion(id, documento.versionActual)
    if (!version) redirect("/admin/documentos?error=doc-no-encontrado")
    const disponibles = await clausulasParaEditor(version)
    const contenido = leerContenido(leer, disponibles)
    if (!contenido.ok) return fallo(anterior, contenido.error, datos)
    resultado = await guardarVersion(id, versionBase, contenido.contenido, nota, autor, leer("asistida_ia") === "1")
  } catch (error) {
    // `redirect` lanza una excepción propia: se deja pasar.
    if (typeof error === "object" && error !== null && "digest" in error) throw error
    console.error("[admin] no se pudo guardar el documento:", error)
    return fallo(anterior, "servidor", datos)
  }
  if (!resultado.ok) return fallo(anterior, resultado.error, datos)
  redirect(`/admin/documentos/${id}?ok=${resultado.creada ? "documento-guardado" : "documento-sin-cambios"}`)
}

// ── Ayuda con IA (datos mínimos) ───────────────────────────────────────────

const limitadorIa = crearLimitador(20, 60 * 60 * 1000)

/**
 * Pide a la IA unas notas o una revisión de incoherencias. La IA NO ve los
 * datos del cliente: todo lo que se le manda pasa por `lib/ia/minimo.ts`
 * (limpieza + una petición que no admite datos del cliente). El resultado es una
 * PROPUESTA que se enseña en pantalla; no se guarda nada hasta que alguien la
 * use y guarde la versión. No se registra nunca lo que se manda ni lo que vuelve.
 */
export async function ayudaIaAccion(datos: FormData): Promise<RespuestaIA> {
  await exigirAdmin()
  const leer = lector(datos)
  const tarea: TareaIA = leer("tarea_ia") === "revision" ? "revision" : "notas"
  const falla = (error: string, donde?: string): RespuestaIA => ({ tarea, error, donde })

  const apiKey = (process.env.ANTHROPIC_API_KEY ?? "").trim()
  if (!apiKey) return falla("ia-no-configurada")
  const id = leer("id")
  if (!esUuid(id)) return falla("doc-no-encontrado")

  try {
    const documento = await obtenerDocumento(id)
    if (!documento) return falla("doc-no-encontrado")
    if (documento.estado !== "borrador") return falla("doc-no-editable")
    const [cliente, version] = await Promise.all([
      obtenerCliente(documento.clienteId),
      obtenerVersion(id, documento.versionActual),
    ])
    if (!cliente || !version) return falla("doc-no-encontrado")

    // Lo que hay AHORA en el editor (aunque no esté guardado).
    const disponibles = await clausulasParaEditor(version)
    const leido = leerContenido(leer, disponibles)
    if (!leido.ok) return falla(leido.error)

    const indicaciones = leer("indicaciones_ia")
    if (indicaciones.length > MAX_INDICACIONES) return falla("doc-largo")
    const indicacionesLimpias = limpiarParaIA(indicaciones, cliente)
    if (!indicacionesLimpias.ok) return falla(indicacionesLimpias.error, "las indicaciones")
    const limpio = limpiarContenido(leido.contenido, cliente)
    if (!limpio.ok) return falla(limpio.error, limpio.donde)

    if (!limitadorIa.intentar(Date.now())) return falla("ia-demasiadas")

    // Para la revisión se monta el documento con marcas en lugar de los datos reales.
    let textoDelDocumento: string | undefined
    if (tarea === "revision") {
      const montado = montarDocumento({
        contenido: limpio.contenido,
        clausulas: disponibles,
        numero: "[NÚMERO]",
        servicio: documento.servicio,
        fecha: claveDiaMadrid(new Date()),
        cliente: CLIENTE_ANONIMO,
        propus: PROPUS_ANONIMO,
      })
      textoDelDocumento = [
        ...montado.clausulas.flatMap((c) => [`${c.numero}. ${c.titulo}`, ...c.parrafos]),
        ...montado.anexos.flatMap((c) => [c.titulo, ...c.parrafos]),
        ...(montado.notas.length > 0 ? ["Notas:", ...montado.notas] : []),
      ].join("\n\n")
    }

    const peticion = construirPeticion({
      tarea,
      tipo: documento.tipo,
      servicio: documento.servicio,
      contenido: limpio.contenido,
      clausulas: leido.contenido.clausulas.map((c) => ({
        codigo: c.codigo,
        titulo: disponibles.find((d) => d.id === c.id)?.titulo ?? "",
      })),
      indicaciones: indicacionesLimpias.texto,
      textoDelDocumento,
    })
    const respuesta = await pedirTexto(peticion, { apiKey, modelo: process.env.IA_MODELO })
    return respuesta.ok ? { tarea, texto: respuesta.texto } : falla(respuesta.error)
  } catch (error) {
    // Solo el tipo de fallo: el mensaje podría arrastrar trozos del documento.
    console.error("[admin] fallo en la ayuda con IA:", error instanceof Error ? error.name : "desconocido")
    return falla("servidor")
  }
}

// ── Cambiar de estado (enviar, aceptar, firmar, anular…) ───────────────────

export async function cambiarEstadoAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/documentos?error=doc-no-encontrado")
  const volver = `/admin/documentos/${id}`

  const nuevo = leer("estado")
  if (!esEstado(nuevo) || nuevo === "borrador") redirect(`${volver}?error=doc-transicion`)
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(`${volver}?error=hecho-por`)
  const detalle = leer("detalle").slice(0, 200)
  const hoy = claveDiaMadrid(new Date())

  let resultado
  let pdf: Uint8Array | null = null
  try {
    if (nuevo === "enviado") {
      // Se comprueba todo ANTES de tocar nada, y el PDF oficial se genera con el día del envío.
      const evaluado = await evaluarDocumento(id, { fecha: hoy })
      if (!evaluado) redirect("/admin/documentos?error=doc-no-encontrado")
      if (evaluado.problemas.length > 0) redirect(`${volver}?error=${evaluado.problemas[0].codigo}`)
      const generado = await generarPdf(evaluado.montado, {
        tipo: evaluado.documento.tipo,
        servicio: evaluado.documento.servicio,
        version: evaluado.version.numero,
        // La misma validez que fija `cambiarEstado` al enviar un presupuesto.
        validoHasta: evaluado.documento.tipo === "presupuesto" ? sumarAFecha(hoy, { dias: 30 }) : null,
        borrador: false,
      })
      if (generado.sustituidos.length > 0) redirect(`${volver}?error=emitir-caracteres`)
      pdf = generado.bytes
    }
    resultado = await cambiarEstado(id, nuevo, autor, hoy, detalle)
    if (resultado.ok && pdf) {
      // Con el documento ya enviado, se archiva EXACTAMENTE lo que se generó. Si esto fallara,
      // el estado ya está bien y el PDF se vuelve a generar al pedirlo (ver la ruta del PDF).
      try {
        const documento = await obtenerDocumento(id)
        const version = documento ? await obtenerVersion(id, documento.versionActual) : null
        if (documento && version) {
          await guardarArchivo(
            {
              clienteId: documento.clienteId,
              documentoId: id,
              versionId: version.id,
              tipo: "pdf_generado",
              nombre: `${documento.numero}-v${version.numero}.pdf`,
              mime: "application/pdf",
              contenido: pdf,
              conservarHasta: documento.conservarHasta,
            },
            autor
          )
        }
      } catch (error) {
        console.error("[admin] documento enviado, pero no se pudo archivar su PDF:", error)
      }
    }
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) throw error
    console.error("[admin] no se pudo cambiar el estado del documento:", error)
    redirect(`${volver}?error=servidor`)
  }
  redirect(resultado.ok ? `${volver}?ok=documento-${nuevo}` : `${volver}?error=${resultado.error}`)
}

// ── Crear desde otro documento (duplicar, contrato desde presupuesto) ─────

export async function crearDesdeAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/documentos?error=doc-no-encontrado")
  const volver = `/admin/documentos/${id}`
  const tipo = leer("tipo")
  if (!esTipo(tipo)) redirect(`${volver}?error=doc-datos`)
  const autor = leerAutor(leer("hecho_por"))
  if (!autor) redirect(`${volver}?error=hecho-por`)

  let resultado
  try {
    const hoy = claveDiaMadrid(new Date())
    resultado = await crearDesde(id, tipo, { hoy, anio: Number(hoy.slice(0, 4)) }, autor)
  } catch (error) {
    console.error("[admin] no se pudo crear el documento a partir de otro:", error)
    redirect(`${volver}?error=servidor`)
  }
  redirect(resultado.ok ? `/admin/documentos/${resultado.id}?ok=documento-creado` : `${volver}?error=${resultado.error}`)
}

// ── Plantillas ─────────────────────────────────────────────────────────────

/** Guarda las cláusulas (por código y en orden) de este documento como plantilla. */
export async function guardarPlantillaAccion(datos: FormData): Promise<void> {
  await exigirAdmin()
  const leer = lector(datos)
  const id = leer("id")
  if (!esUuid(id)) redirect("/admin/documentos?error=doc-no-encontrado")
  const volver = `/admin/documentos/${id}`
  const nombre = leer("nombre").slice(0, 80)
  if (!nombre) redirect(`${volver}?error=plantilla-nombre`)

  let resultado
  try {
    const documento = await obtenerDocumento(id)
    const version = documento ? await obtenerVersion(id, documento.versionActual) : null
    if (!documento || !version) redirect("/admin/documentos?error=doc-no-encontrado")
    const c = version.contenido
    resultado = await guardarPlantilla({
      nombre,
      tipo: documento.tipo,
      servicio: documento.servicio,
      codigos: c.clausulas.map((x) => x.codigo),
      // El contenido de un documento no lleva datos del cliente (se insertan al montar).
      contenido: { variables: c.variables, partidas: c.partidas, notas: c.notas, ivaPct: c.ivaPct },
    })
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) throw error
    console.error("[admin] no se pudo guardar la plantilla:", error)
    redirect(`${volver}?error=servidor`)
  }
  redirect(resultado.ok ? `${volver}?ok=plantilla-guardada` : `${volver}?error=${resultado.error}`)
}

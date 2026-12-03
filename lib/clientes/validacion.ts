/**
 * Lectura y validación de los datos de un cliente del generador de contratos.
 * Funciones puras (sin base de datos ni Next): reciben una función
 * `leer(campo)` que devuelve el texto recortado, o "" si no hay, y devuelven
 * los datos limpios o un código de error que la pantalla traduce
 * (ver lib/admin/mensajes.ts).
 *
 * Las reglas son las mismas que los `check` de la tabla `clientes` (migración
 * 004): la base es la última barrera, pero aquí se avisa antes y con un mensaje
 * que se entiende.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
export type Leer = (campo: string) => string

/** Quién hace cada cambio. Es el usuario compartido del admin, así que se pregunta siempre. */
export const AUTORES = ["Xexu", "Jesús"] as const
export type Autor = (typeof AUTORES)[number]

export const TIPOS_PERSONA = ["sociedad", "persona_fisica"] as const
export type TipoPersona = (typeof TIPOS_PERSONA)[number]

export const NOMBRE_TIPO_PERSONA: Record<TipoPersona, string> = {
  sociedad: "Sociedad (S.L., S.A., comunidad…)",
  persona_fisica: "Persona física (autónomo)",
}

export type DatosCliente = {
  tipoPersona: TipoPersona
  nombreFiscal: string
  nombreComercial: string
  nif: string
  direccion: string
  codigoPostal: string
  municipio: string
  provincia: string
  pais: string
  email: string
  telefono: string
  representante: string
  cargoRepresentante: string
  datoActividad: string
  notas: string
}

export type ErrorCliente = { ok: false; error: string }

/** Longitudes máximas: que un campo no se convierta en un texto de página entera. */
const MAX = {
  nombre: 200,
  nif: 20,
  linea: 200,
  corto: 80,
  notas: 2000,
} as const

export function leerAutor(texto: string): Autor | null {
  return (AUTORES as readonly string[]).includes(texto) ? (texto as Autor) : null
}

// ── Historial ──────────────────────────────────────────────────────────────

/** Etiqueta de cada campo, para el historial («qué cambió»; nunca el valor). */
const ETIQUETAS: [keyof DatosCliente, string][] = [
  ["tipoPersona", "tipo de persona"],
  ["nombreFiscal", "nombre fiscal"],
  ["nombreComercial", "nombre comercial"],
  ["nif", "NIF"],
  ["direccion", "dirección"],
  ["codigoPostal", "código postal"],
  ["municipio", "municipio"],
  ["provincia", "provincia"],
  ["pais", "país"],
  ["email", "correo"],
  ["telefono", "teléfono"],
  ["representante", "representante"],
  ["cargoRepresentante", "cargo del representante"],
  ["datoActividad", "dato de la actividad"],
  ["notas", "notas"],
]

/** Qué campos son distintos entre el cliente guardado y los datos nuevos. */
export function camposCambiados(antes: DatosCliente, despues: DatosCliente): string[] {
  return ETIQUETAS.filter(([clave]) => antes[clave] !== despues[clave]).map(([, etiqueta]) => etiqueta)
}

// ── NIF, NIE y CIF ─────────────────────────────────────────────────────────

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE"
const LETRAS_CONTROL_CIF = "JABCDEFGHI"

/** Quita espacios, guiones y puntos y pasa a mayúsculas: «b-12.345.678» → «B12345678». */
export function normalizarNif(texto: string): string {
  return texto.replace(/[\s.\-]/g, "").toUpperCase()
}

function letraDni(numero: number): string {
  return LETRAS_DNI[numero % 23]
}

/** DNI (8 cifras + letra) y NIE (X, Y o Z + 7 cifras + letra), con su letra de control. */
function esDniONie(nif: string): boolean {
  const dni = /^(\d{8})([A-Z])$/.exec(nif)
  if (dni) return letraDni(Number(dni[1])) === dni[2]
  const nie = /^([XYZ])(\d{7})([A-Z])$/.exec(nif)
  if (nie) return letraDni(Number(`${"XYZ".indexOf(nie[1])}${nie[2]}`)) === nie[3]
  return false
}

/** CIF: una letra de tipo, 7 cifras y un control (cifra o letra, según el tipo). */
function esCif(nif: string): boolean {
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(nif)
  if (!m) return false
  const cifras = m[2].split("").map(Number)
  let suma = 0
  cifras.forEach((c, i) => {
    if (i % 2 === 0) {
      const doble = c * 2
      suma += Math.floor(doble / 10) + (doble % 10)
    } else {
      suma += c
    }
  })
  const digito = (10 - (suma % 10)) % 10
  const letra = LETRAS_CONTROL_CIF[digito]
  const control = m[3]
  // P, Q, R, S, N y W llevan siempre letra; A, B, E y H, siempre cifra; el resto, cualquiera.
  if ("PQRSNW".includes(m[1])) return control === letra
  if ("ABEH".includes(m[1])) return control === String(digito)
  return control === letra || control === String(digito)
}

/** NIF de persona física que no es DNI ni NIE (K, L y M): letra, 7 cifras y letra. */
function esNifEspecial(nif: string): boolean {
  return /^[KLM]\d{7}[A-Z]$/.test(nif)
}

/** Un NIF español válido (DNI, NIE o CIF). */
export function nifEspanolValido(texto: string): boolean {
  const nif = normalizarNif(texto)
  return esDniONie(nif) || esCif(nif) || esNifEspecial(nif)
}

// ── Otros campos ───────────────────────────────────────────────────────────

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RE_TELEFONO = /^[+\d][\d\s().\-]{5,24}$/

function esEspana(pais: string): boolean {
  return /^espa[nñ]a$/i.test(pais.trim())
}

/** Casilla marcada (`on`) o no: la declaración de actividad económica. */
function marcada(texto: string): boolean {
  return texto === "on" || texto === "true" || texto === "1"
}

// ── Valores del formulario ─────────────────────────────────────────────────

/** Nombres de los campos del formulario (los que lee `leerCliente`, más quién lo hace). */
export const CAMPOS_CLIENTE = [
  "tipo_persona",
  "nombre_fiscal",
  "nombre_comercial",
  "nif",
  "direccion",
  "codigo_postal",
  "municipio",
  "provincia",
  "pais",
  "email",
  "telefono",
  "representante",
  "cargo_representante",
  "actividad_economica",
  "dato_actividad",
  "notas",
  "hecho_por",
] as const

export type ValoresCliente = Partial<Record<(typeof CAMPOS_CLIENTE)[number], string>>

/** Lo escrito en el formulario, para volver a pintarlo si algo no pasa la validación. */
export function valoresEscritos(leer: Leer): ValoresCliente {
  const valores: ValoresCliente = {}
  for (const campo of CAMPOS_CLIENTE) valores[campo] = leer(campo)
  return valores
}

/** Un cliente guardado, con los nombres de campo del formulario, para editarlo. */
export function valoresDeCliente(c: DatosCliente): ValoresCliente {
  return {
    tipo_persona: c.tipoPersona,
    nombre_fiscal: c.nombreFiscal,
    nombre_comercial: c.nombreComercial,
    nif: c.nif,
    direccion: c.direccion,
    codigo_postal: c.codigoPostal,
    municipio: c.municipio,
    provincia: c.provincia,
    pais: c.pais,
    email: c.email,
    telefono: c.telefono,
    representante: c.representante,
    cargo_representante: c.cargoRepresentante,
    // Un cliente guardado ya declaró su actividad económica (lo exige la base).
    actividad_economica: "on",
    dato_actividad: c.datoActividad,
    notas: c.notas,
  }
}

// ── Lectura del formulario ─────────────────────────────────────────────────

/**
 * Lee el formulario de un cliente. No registra a nadie que no contrate para su
 * actividad económica (Propus no contrata con consumidores): sin la
 * declaración marcada, no pasa; y una persona física, además, necesita un dato
 * objetivo que la respalde (alta de autónomo, colegiación, registro turístico…).
 */
export function leerCliente(leer: Leer): { ok: true; cliente: DatosCliente } | ErrorCliente {
  const tipo = leer("tipo_persona")
  if (!(TIPOS_PERSONA as readonly string[]).includes(tipo)) {
    return { ok: false, error: "cliente-tipo" }
  }
  const tipoPersona = tipo as TipoPersona

  const nombreFiscal = leer("nombre_fiscal")
  if (!nombreFiscal) return { ok: false, error: "cliente-nombre" }

  const pais = leer("pais") || "España"
  const nif = normalizarNif(leer("nif"))
  if (!nif) return { ok: false, error: "cliente-nif" }
  // Fuera de España no hay forma de comprobar el identificador: se acepta tal cual.
  if (esEspana(pais) && !nifEspanolValido(nif)) return { ok: false, error: "cliente-nif-invalido" }

  const email = leer("email")
  if (email && !RE_EMAIL.test(email)) return { ok: false, error: "cliente-email" }
  const telefono = leer("telefono")
  if (telefono && !RE_TELEFONO.test(telefono)) return { ok: false, error: "cliente-telefono" }

  if (!marcada(leer("actividad_economica"))) return { ok: false, error: "cliente-sin-actividad" }
  const datoActividad = leer("dato_actividad")
  if (tipoPersona === "persona_fisica" && !datoActividad) {
    return { ok: false, error: "cliente-sin-dato-actividad" }
  }

  const cliente: DatosCliente = {
    tipoPersona,
    nombreFiscal,
    nombreComercial: leer("nombre_comercial"),
    nif,
    direccion: leer("direccion"),
    codigoPostal: leer("codigo_postal"),
    municipio: leer("municipio"),
    provincia: leer("provincia"),
    pais,
    email,
    telefono,
    representante: leer("representante"),
    cargoRepresentante: leer("cargo_representante"),
    datoActividad,
    notas: leer("notas"),
  }

  const demasiadoLargo =
    cliente.nombreFiscal.length > MAX.nombre ||
    cliente.nombreComercial.length > MAX.nombre ||
    cliente.nif.length > MAX.nif ||
    cliente.direccion.length > MAX.linea ||
    cliente.representante.length > MAX.nombre ||
    cliente.cargoRepresentante.length > MAX.corto ||
    cliente.codigoPostal.length > MAX.corto ||
    cliente.municipio.length > MAX.corto ||
    cliente.provincia.length > MAX.corto ||
    cliente.pais.length > MAX.corto ||
    cliente.email.length > MAX.linea ||
    cliente.telefono.length > MAX.corto ||
    cliente.datoActividad.length > MAX.linea ||
    cliente.notas.length > MAX.notas
  if (demasiadoLargo) return { ok: false, error: "cliente-largo" }

  return { ok: true, cliente }
}

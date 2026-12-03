// Pruebas de la IA con datos mínimos. Se ejecutan con `npm test` (node --test).
// Lo que importa: LA IA NUNCA VE los datos del cliente.
import test from "node:test"
import assert from "node:assert/strict"
import {
  MARCA_CLIENTE,
  construirPeticion,
  limpiarContenido,
  limpiarParaIA,
  pareceDatoPersonal,
  quitarDatosDelCliente,
} from "./minimo.ts"
import { crearLimitador } from "./limite.ts"
import { MODELO_POR_DEFECTO, pedirTexto } from "./llamada.ts"
import { montarDocumento } from "../documentos/montaje.ts"

const cliente = {
  nombreFiscal: "Clínica Podológica Ejemplo, S.L.",
  nombreComercial: "Podología Ejemplo",
  nif: "B12345674",
  direccion: "Calle Mayor 12, 2.º B",
  codigoPostal: "22300",
  municipio: "Barbastro",
  email: "info@ejemplo.es",
  telefono: "+34 600 111 222",
  representante: "Ana Pérez Gómez",
}

const contenido = {
  titulo: "Contrato de servicio AutoClinic",
  clausulas: [{ id: "a", codigo: "OBJ-01", version: 1 }, { id: "b", codigo: "PAG-02", version: 1 }],
  variables: { plazo_dias: "30" },
  partidas: [
    { concepto: "Alta y puesta en marcha", cantidad: 1, precioCent: 95000, periodicidad: "unico" },
    { concepto: "Cuota mensual", cantidad: 1, precioCent: 5900, periodicidad: "mensual" },
  ],
  notas: "", ivaPct: 21,
}

test("los datos del cliente se cambian por la marca, con tildes, mayúsculas y separadores distintos", () => {
  const t = quitarDatosDelCliente(
    "Contrato con CLINICA PODOLOGICA EJEMPLO, S.L. (NIF b-1234 5674), representada por ana perez gomez, " +
      "en calle mayor 12, 2.º b. Correo INFO@EJEMPLO.ES, tel. 600.111.222 y +34600111222.",
    cliente
  )
  for (const dato of ["ejemplo", "1234", "ana", "perez", "calle mayor", "info@", "600"]) {
    assert.ok(!normalizarEnTexto(t).includes(dato), `queda «${dato}» en: ${t}`)
  }
  assert.ok(t.includes(MARCA_CLIENTE))
})

function normalizarEnTexto(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

test("un texto sin datos del cliente no se toca", () => {
  const t = "Plazo de entrega de 30 días desde el pago del alta."
  assert.equal(quitarDatosDelCliente(t, cliente), t)
})

test("los datos muy cortos no tapan media frase", () => {
  const poco = { ...cliente, nombreFiscal: "SL", nombreComercial: "", municipio: "Ai", representante: "" }
  const t = "El servicio sale en SL y en Ai."
  assert.equal(quitarDatosDelCliente(t, poco), t)
})

test("lo que parece un dato personal desconocido se rechaza", () => {
  assert.equal(pareceDatoPersonal("escríbeme a otra.persona@dominio.com"), true)
  assert.equal(pareceDatoPersonal("llama al 976 12 34 56"), true)
  assert.equal(pareceDatoPersonal("NIF 12345678Z"), true)
  assert.equal(pareceDatoPersonal("CIF A28017895"), true)
  assert.equal(pareceDatoPersonal("pago de 950,00 € en 30 días, versión C-2026-0001, cláusula PAG-02"), false)
  assert.equal(limpiarParaIA("manda un correo a x@y.es", cliente).error, "ia-datos-personales")
  const ok = limpiarParaIA("Entrega para Podología Ejemplo en 30 días", cliente)
  assert.equal(ok.ok, true)
  assert.equal(ok.texto, `Entrega para ${MARCA_CLIENTE} en 30 días`)
})

test("LA PETICIÓN NO LLEVA NINGÚN DATO DEL CLIENTE (notas)", () => {
  const indic = limpiarParaIA("Que quede claro que Podología Ejemplo recibe formación de 2 horas.", cliente)
  assert.equal(indic.ok, true)
  const p = construirPeticion({
    tarea: "notas", tipo: "contrato", servicio: "autoclinic", contenido,
    clausulas: [{ codigo: "OBJ-01", titulo: "Objeto del contrato" }, { codigo: "PAG-02", titulo: "Plazo de pago" }],
    indicaciones: indic.texto,
  })
  const todo = normalizarEnTexto(`${p.sistema}\n${p.usuario}`)
  for (const dato of ["ejemplo", "b12345674", "calle mayor", "barbastro", "22300", "info@", "600 111", "ana perez", "podologica"]) {
    assert.ok(!todo.includes(dato), `la petición lleva «${dato}»`)
  }
  assert.ok(p.usuario.includes("OBJ-01: Objeto del contrato"))
  assert.ok(p.usuario.includes("950,00 €"))
  assert.ok(p.usuario.includes("plazo dias: 30"))
  assert.ok(p.usuario.includes(MARCA_CLIENTE))
  // Solo código y título de las cláusulas: nunca su texto.
  assert.ok(!p.usuario.includes("prestará"))
})

test("LA REVISIÓN SE HACE SOBRE UN DOCUMENTO MONTADO CON MARCAS, NO CON EL CLIENTE", () => {
  const marcas = {
    nombreFiscal: "[CLIENTE]", nif: "[NIF DEL CLIENTE]", direccion: "[DOMICILIO DEL CLIENTE]", codigoPostal: "", municipio: "",
    provincia: "", pais: "", representante: "[REPRESENTANTE]", cargoRepresentante: "",
  }
  const montado = montarDocumento({
    contenido,
    clausulas: [
      { id: "a", codigo: "OBJ-01", version: 1, titulo: "Objeto", estado: "validada", texto: "{{propus_nombre}} prestará a {{cliente_nombre}} (NIF {{cliente_nif}}), domicilio {{cliente_domicilio}}, el servicio de {{servicio}}." },
      { id: "b", codigo: "PAG-02", version: 1, titulo: "Pago", estado: "validada", texto: "Pago en {{plazo_dias}} días." },
    ],
    numero: "C-2026-0001", servicio: "autoclinic", fecha: "2026-11-25",
    cliente: marcas,
    propus: { nombre: "[PROPUS]", identificacion: "", domicilio: "", correo: "" },
  })
  const texto = montado.clausulas.flatMap((c) => [c.titulo, ...c.parrafos]).join("\n")
  const p = construirPeticion({
    tarea: "revision", tipo: "contrato", servicio: "autoclinic", contenido,
    clausulas: [{ codigo: "OBJ-01", titulo: "Objeto" }], indicaciones: "", textoDelDocumento: texto,
  })
  assert.ok(p.usuario.includes("[CLIENTE]"))
  assert.ok(p.usuario.includes("[NIF DEL CLIENTE]"))
  for (const dato of ["ejemplo", "b12345674", "ana perez", "calle mayor"]) {
    assert.ok(!normalizarEnTexto(p.usuario).includes(dato), `la revisión lleva «${dato}»`)
  }
})

test("se limpia todo el texto libre del documento: título, conceptos, datos y notas", () => {
  const sucio = {
    ...contenido,
    titulo: "Web para Podología Ejemplo",
    partidas: [{ concepto: "Alta de Clínica Podológica Ejemplo, S.L.", cantidad: 1, precioCent: 100, periodicidad: "unico" }],
    variables: { plazo_dias: "30", contacto: "Ana Pérez Gómez" },
    notas: "Entregar a info@ejemplo.es",
  }
  const r = limpiarContenido(sucio, cliente)
  assert.equal(r.ok, true)
  assert.equal(r.contenido.titulo, `Web para ${MARCA_CLIENTE}`)
  assert.equal(r.contenido.partidas[0].concepto, `Alta de ${MARCA_CLIENTE}`)
  assert.equal(r.contenido.variables.contacto, MARCA_CLIENTE)
  assert.equal(r.contenido.variables.plazo_dias, "30")
  assert.equal(r.contenido.notas, `Entregar a ${MARCA_CLIENTE}`)
  // El original no se toca.
  assert.equal(sucio.titulo, "Web para Podología Ejemplo")
})

test("un dato personal desconocido en cualquier campo lo rechaza y dice dónde", () => {
  const conCorreoAjeno = limpiarContenido({ ...contenido, notas: "Escribir a otra@persona.es" }, cliente)
  assert.deepEqual(conCorreoAjeno, { ok: false, error: "ia-datos-personales", donde: "las notas" })
  const conTelefono = limpiarContenido({ ...contenido, variables: { contacto_tecnico: "976 12 34 56" } }, cliente)
  assert.equal(conTelefono.ok, false)
  assert.match(conTelefono.donde, /contacto tecnico/)
})

test("el limitador deja pasar hasta el máximo por ventana y luego libera", () => {
  const l = crearLimitador(3, 1000)
  assert.equal(l.intentar(0), true)
  assert.equal(l.intentar(10), true)
  assert.equal(l.intentar(20), true)
  assert.equal(l.intentar(30), false)
  assert.equal(l.intentar(999), false)
  assert.equal(l.intentar(1000), true) // la primera (t=0) ya salió de la ventana
  assert.equal(l.intentar(1005), false) // la de t=10 todavía no
  assert.equal(l.intentar(1010), true)
  assert.equal(l.intentar(1015), false)
})

test("la petición lleva las reglas: nada de inventar cláusulas ni de asesorar", () => {
  const p = construirPeticion({ tarea: "notas", tipo: "presupuesto", servicio: "ruralprop", contenido, clausulas: [], indicaciones: "" })
  assert.match(p.sistema, /NO inventes cláusulas/)
  assert.match(p.sistema, /No des asesoramiento jurídico/)
  assert.match(p.sistema, /No se te dan los datos del cliente/)
})

// ── La llamada ─────────────────────────────────────────────────────────────

const peticion = { sistema: "S", usuario: "U" }
const respuesta = (cuerpo, status = 200) => async () => new Response(JSON.stringify(cuerpo), { status })

test("la llamada manda la clave y el modelo, y devuelve el texto", async () => {
  let visto
  const fetchFn = async (url, init) => {
    visto = { url, init }
    return new Response(JSON.stringify({ content: [{ type: "text", text: "Hola " }, { type: "text", text: "mundo" }] }))
  }
  const r = await pedirTexto(peticion, { apiKey: "clave-x", fetchFn })
  assert.deepEqual(r, { ok: true, texto: "Hola \nmundo" })
  assert.equal(visto.url, "https://api.anthropic.com/v1/messages")
  assert.equal(visto.init.headers["x-api-key"], "clave-x")
  assert.equal(visto.init.headers["anthropic-version"], "2023-06-01")
  const cuerpo = JSON.parse(visto.init.body)
  assert.equal(cuerpo.model, MODELO_POR_DEFECTO)
  assert.equal(cuerpo.system, "S")
  assert.deepEqual(cuerpo.messages, [{ role: "user", content: "U" }])
})

test("la llamada traduce los fallos a códigos y no revienta", async () => {
  assert.deepEqual(await pedirTexto(peticion, { apiKey: "k", fetchFn: respuesta({}, 429) }), { ok: false, error: "ia-limite" })
  assert.deepEqual(await pedirTexto(peticion, { apiKey: "k", fetchFn: respuesta({}, 500) }), { ok: false, error: "ia-error" })
  assert.deepEqual(await pedirTexto(peticion, { apiKey: "k", fetchFn: respuesta({ content: [] }) }), { ok: false, error: "ia-vacia" })
  assert.deepEqual(await pedirTexto(peticion, { apiKey: "k", fetchFn: async () => { throw new Error("red caída") } }), { ok: false, error: "ia-error" })
  const lento = (_u, init) => new Promise((_, rechazar) => init.signal.addEventListener("abort", () => rechazar(Object.assign(new Error("x"), { name: "AbortError" }))))
  assert.deepEqual(await pedirTexto(peticion, { apiKey: "k", fetchFn: lento, tiempoMs: 20 }), { ok: false, error: "ia-tiempo" })
})

test("la respuesta se recorta si es desmesurada", async () => {
  const r = await pedirTexto(peticion, { apiKey: "k", fetchFn: respuesta({ content: [{ type: "text", text: "x".repeat(9000) }] }) })
  assert.equal(r.ok, true)
  assert.equal(r.texto.length, 4000)
})

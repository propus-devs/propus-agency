import { DIAS_SEMANA } from "@/lib/reservas/validacion"

/**
 * Avisos del admin. Las acciones redirigen con un código corto (?ok=… o
 * ?error=…) y la pantalla lo traduce aquí. Solo se muestran códigos conocidos:
 * nunca se pinta tal cual un texto que venga en la URL.
 */

const OK: Record<string, string> = {
  agenda: "Cambios guardados.",
  "bloqueo-creado": "Bloqueo añadido.",
  "bloqueo-borrado": "Bloqueo eliminado.",
  "reserva-cancelada": "Reserva cancelada.",
  barajado: "Listo: se esconden otros huecos (el mismo porcentaje).",
  "cliente-creado": "Cliente creado.",
  "cliente-guardado": "Cambios del cliente guardados.",
  "enlace-anulado": "Enlace anulado: ya no sirve.",
  "alta-descartada": "Alta descartada: sus datos se han borrado.",
  "clausula-creada": "Cláusula creada como borrador.",
  "clausula-guardada": "Cláusula guardada.",
  "clausula-validada": "Cláusula validada: ya se puede usar en documentos.",
  "clausula-retirada": "Cláusula retirada: no se ofrecerá en documentos nuevos.",
  "clausula-version-creada": "Nueva versión creada como borrador, con el mismo texto.",
  "documento-creado": "Documento creado como borrador.",
  "documento-guardado": "Versión nueva guardada.",
  "documento-sin-cambios": "No había cambios: no se ha creado ninguna versión.",
  "documento-enviado": "Documento marcado como enviado. Ya no se puede editar.",
  "documento-aceptado": "Presupuesto marcado como aceptado.",
  "documento-firmado": "Documento marcado como firmado.",
  "documento-rechazado": "Documento marcado como rechazado.",
  "documento-caducado": "Documento marcado como caducado.",
  "documento-anulado": "Documento anulado.",
  "plantilla-guardada": "Plantilla guardada con las cláusulas de este documento.",
  "archivo-subido": "Archivo guardado en el cliente.",
}

const ERROR: Record<string, string> = {
  incorrecta: "Contraseña incorrecta.",
  "no-configurado":
    "El acceso no está configurado: faltan ADMIN_PASSWORD_HASH y AUTH_SECRET en las variables de entorno.",
  servidor: "No se ha podido guardar. Inténtalo de nuevo en unos segundos.",
  "ajustes-invalidos":
    "Revisa los ajustes: la duración va de 5 a 240 min, el descanso de 0 a 120, el aviso mínimo de 0 a 720 h y los días por delante de 1 a 120.",
  "bloqueo-fecha": "La fecha del bloqueo no es válida.",
  "bloqueo-hora": "La hora del bloqueo no es válida (o esa hora no existe por el cambio de hora).",
  "bloqueo-orden": "El bloqueo tiene que terminar después de empezar.",
  "reserva-no-encontrada": "No se ha encontrado la reserva (puede que ya estuviera cancelada).",
  "hueco-no-valido": "Ese hueco ya no existe en el horario o está reservado o bloqueado.",
  "hecho-por": "Indica quién hace el cambio: Xexu o Jesús.",
  "cliente-tipo": "Elige si el cliente es una sociedad o una persona física.",
  "cliente-nombre": "Falta el nombre fiscal del cliente (el que irá en el contrato).",
  "cliente-nif": "Falta el NIF o CIF del cliente.",
  "cliente-nif-invalido":
    "El NIF o CIF no es válido (revisa la letra o el dígito de control). Si el cliente no es de España, cambia el país.",
  "cliente-email": "El correo del cliente no parece válido.",
  "cliente-telefono": "El teléfono del cliente no parece válido.",
  "cliente-sin-actividad":
    "Propus sólo contrata con quien lo hace para su actividad profesional o empresarial. Marca la declaración si es el caso; si no, no se puede registrar.",
  "cliente-sin-dato-actividad":
    "Una persona física necesita un dato que respalde su actividad (alta de autónomo, colegiación, registro turístico…).",
  "cliente-largo": "Algún campo del cliente es demasiado largo.",
  "cliente-nif-repetido": "Ya hay un cliente con ese NIF o CIF.",
  "cliente-no-encontrado": "No se ha encontrado el cliente.",
  "alta-no-encontrada":
    "No se ha encontrado el alta: puede que ya la revisara tu socio o que se borrara al cumplir su plazo.",
  "alta-nota-larga": "La nota es demasiado larga (80 caracteres como mucho).",
  "clausula-codigo":
    "El código tiene que ser como RESP-01: de dos a cinco letras, un guion y dos cifras (los del playbook legal).",
  "clausula-titulo": "Falta el título de la cláusula.",
  "clausula-largo": "El título o el texto de la cláusula es demasiado largo.",
  "clausula-variable":
    "Hay una variable mal escrita. Se escriben así: {{plazo_dias}} (minúsculas, cifras y guion bajo, con dos llaves a cada lado).",
  "clausula-asesor": "Escribe el nombre de quien ha validado el texto (el asesor o la gestoría).",
  "clausula-fecha": "La fecha de validación no es válida o es futura.",
  "clausula-codigo-repetido":
    "Ya existe una cláusula con ese código. Para cambiar su texto, abre la cláusula y crea una versión nueva.",
  "clausula-no-encontrada": "No se ha encontrado la cláusula.",
  "clausula-no-editable":
    "Esa versión ya está validada o retirada y no se puede editar. Crea una versión nueva desde ella.",
  "clausula-sin-texto": "No se puede validar una cláusula sin texto.",
  "importar-vacio": "Pega el texto del paquete de cláusulas.",
  "importar-largo": "El texto pegado es demasiado largo. Impórtalo en dos veces.",
  "importar-nada":
    "No se ha encontrado ninguna cláusula que se pueda importar. Cada una va con un título «### CÓDIGO · Título» y su texto entre ```.",
  "doc-no-encontrado": "No se ha encontrado el documento.",
  "doc-titulo": "Falta el título del documento.",
  "doc-largo": "Algún texto del documento es demasiado largo.",
  "doc-iva": "El IVA tiene que ser un porcentaje entero entre 0 y 30.",
  "doc-partida-concepto": "Hay una partida con importe pero sin concepto.",
  "doc-partida-precio": "El precio de una partida no es válido. Escríbelo como 950 o 950,50.",
  "doc-partida-cantidad": "La cantidad de una partida tiene que ser un número entero de 1 en adelante.",
  "doc-partida-valor": "El «valor por separado» de una partida no es válido. Escríbelo como 95 o 95,50, o déjalo vacío.",
  "doc-origen": "Desde este documento no se puede crear ese otro (un contrato sale de un presupuesto aceptado).",
  "doc-no-editable": "Este documento ya no es un borrador: no se puede editar.",
  "doc-version-cambiada":
    "Otra persona ha guardado una versión mientras tú editabas. No se ha guardado nada tuyo: recarga la página para ver su versión y vuelve a aplicar tus cambios.",
  "doc-transicion": "Ese cambio de estado no está permitido desde el estado actual.",
  "doc-clausula-no-validada": "El documento lleva una cláusula que no está validada.",
  "doc-falta-firmado": "Antes de marcarlo como firmado, archiva el PDF firmado en este documento.",
  "doc-datos": "Faltan datos para crear el documento: cliente, tipo y servicio.",
  "plan-tarifa": "Alguna de las tarifas elegidas del plan de RuralProp ya no existe. Recarga la página y vuelve a elegir.",
  "plan-precio": "El precio escrito para el alta o la cuota no es un importe válido (por ejemplo 250 o 29,50).",
  "plan-precio-sin-tarifa": "Para cambiar el precio del alta o de la cuota, elige primero cuál es.",
  "plan-demasiadas": "El plan elegido lleva demasiadas partidas.",
  "plantilla-repetida": "Ya hay una plantilla con ese nombre.",
  "plantilla-nombre": "Escribe un nombre para la plantilla.",
  "emitir-sin-titulo": "Falta el título del documento.",
  "emitir-sin-partidas": "Un presupuesto necesita al menos una partida con importe.",
  "emitir-sin-clausulas": "Un contrato necesita al menos una cláusula.",
  "emitir-clausula-no-validada": "Hay una cláusula sin validar o retirada.",
  "emitir-faltan-variables": "Faltan datos por rellenar en el texto.",
  "emitir-caracteres":
    "El texto lleva caracteres que el PDF no sabe dibujar (símbolos raros, flechas, emojis…). Descarga el borrador, busca los «?» y cámbialos.",
  "emitir-faltan-datos-propus":
    "Faltan los datos de Propus (EMPRESA_NOMBRE, EMPRESA_IDENTIFICACION y EMPRESA_DOMICILIO en las variables de entorno).",
  "ia-no-configurada": "La IA no está configurada: falta ANTHROPIC_API_KEY en las variables de entorno.",
  "ia-datos-personales":
    "Hay algo que parece un dato personal (correo, teléfono o NIF) que no es del cliente conocido. Quítalo antes de usar la IA: no debe ver datos de personas.",
  "ia-demasiadas": "Demasiadas peticiones a la IA en la última hora. Espera un rato.",
  "ia-limite": "La IA está saturada o sin saldo. Inténtalo más tarde.",
  "ia-error": "La IA no ha podido contestar.",
  "ia-tiempo": "La IA ha tardado demasiado en contestar.",
  "ia-vacia": "La IA no ha devuelto nada.",
  "archivo-vacio": "El archivo está vacío.",
  "archivo-grande": "El archivo pesa más de 10 MB.",
  "archivo-tipo": "Sólo se admiten PDF, PNG y JPEG (se comprueba el contenido, no la extensión).",
  "archivo-datos": "Faltan datos para archivar el fichero: elige el cliente y el tipo.",
}

const ERROR_HORARIO: Record<string, string> = {
  "horario-incompleto": "falta la hora de inicio o la de fin de un tramo",
  "horario-invalido": "hay una hora que no es válida",
  "horario-orden": "un tramo termina antes de empezar",
  "horario-solape": "dos tramos se pisan",
}

export function textoOk(codigo: string | undefined): string | null {
  return (codigo && OK[codigo]) || null
}

export function textoError(
  codigo: string | undefined,
  extra: { dia?: string; espera?: string } = {}
): string | null {
  if (!codigo) return null
  if (codigo === "bloqueado") {
    const minutos = Number(extra.espera)
    const cuanto = Number.isInteger(minutos) && minutos > 0 && minutos <= 60 ? `${minutos} min` : "un rato"
    return `Demasiados intentos. Vuelve a probar en ${cuanto}.`
  }
  const horario = ERROR_HORARIO[codigo]
  if (horario) {
    const dia = Number(extra.dia)
    const nombre = Number.isInteger(dia) && dia >= 1 && dia <= 7 ? DIAS_SEMANA[dia - 1] : null
    return `Horario sin guardar: ${nombre ? `el ${nombre.toLowerCase()}, ` : ""}${horario}.`
  }
  return ERROR[codigo] ?? null
}

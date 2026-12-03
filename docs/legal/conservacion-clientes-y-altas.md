# Conservación de los datos de clientes y altas por enlace

Estudio del 3 de diciembre de 2026, para el enlace de alta de clientes del admin y para la ficha de cliente del
generador de contratos. **No es un dictamen legal**: es la propuesta que validan los asesores. Lo marcado como
«hecho» ya está en el código; lo marcado como «propuesta» no se ha construido.

## 1. Qué normas marcan los plazos

| Norma | Qué dice | Plazo |
|---|---|---|
| RGPD art. 5.1.e | Los datos se guardan solo el tiempo necesario para su finalidad | — |
| RGPD art. 5.1.c | Se piden solo los datos necesarios | — |
| RGPD art. 13 | Al recoger los datos hay que informar: quién, para qué, base, plazos, derechos | — |
| LOPDGDD art. 32 | Si ya no hacen falta pero la ley obliga a guardarlos, se **bloquean**: apartados, sin usarse, solo a disposición de jueces, Hacienda o la AEPD; al acabar el plazo, se borran | — |
| Código de Comercio art. 30 | Correspondencia, documentación y justificantes del negocio | 6 años |
| Ley General Tributaria arts. 66 y 70; RD 1619/2012 art. 19 | Facturas y justificantes fiscales (prescripción) | 4 años |
| Código Civil art. 1964.2 | Reclamar por un contrato (acciones personales) | 5 años |
| Ley 10/2010 (blanqueo) | 10 años, pero solo para sujetos obligados: Propus no lo es | No aplica |

El 24 de noviembre se adoptó una **regla única de 6 años** para lo contratado (cubre los 4 fiscales y los 5
civiles), 12 meses para lo que no llega a contratarse y 30 días para los borradores. Duda para los asesores: si el
Código de Comercio obliga a Iberium Group LLC (EE. UU.) en su actividad en España; los 6 años se mantienen por
prudencia.

## 2. Plazos

| Dato | Se guarda | Desde | Después | Estado |
|---|---|---|---|---|
| Enlace de alta sin usar | 7 días | Se crea | Caduca y se borra (solo lleva una nota interna) | Hecho |
| Alta enviada y sin revisar | 30 días | El cliente la envía | Se borra sola | Hecho |
| Alta descartada en el admin | 0 | Se descarta | Se borra en el momento | Hecho |
| Alta aceptada en el admin | 0 | Se acepta | Pasa a la ficha de cliente y la solicitud se borra: no queda copia | Hecho |
| IP de quien envía el alta | Solo en memoria | — | Nunca se guarda (solo limita envíos por hora) | Hecho |
| Ficha de cliente que contrata | Mientras dure la relación + 6 años | Fin del último contrato | Bloqueo durante los 6 años; luego, borrado | Propuesta |
| Ficha de cliente que nunca contrata | 12 meses | Último presupuesto cerrado (o el alta, si no hubo ninguno) | Borrado | Propuesta |
| Historial de la ficha (`cliente_eventos`) | Igual que la ficha | — | Se borra con ella (`on delete cascade`) | Hecho en la base |
| Presupuestos y contratos | 6 años lo aceptado o firmado; 12 meses lo que no cuajó; 30 días los borradores | Cierre | Solo se calcula (`conservar_hasta`); no se borra nada solo | Hecho (cálculo) |
| Facturas archivadas | 6 años (cubre los 4 fiscales) | Emisión | Igual que los contratos | Propuesta |
| Copias de seguridad de la base | 30 días de rotación | Cada copia | Lo borrado desaparece de las copias en 30 días como mucho | Pendiente: copias diarias a partir de finales de diciembre de 2026 / principios de 2027 (con la migración) |

**Por qué 30 días para el alta sin revisar:** es el mismo plazo que las reservas de llamadas, sobra para
revisarla y no hay ninguna obligación de guardar una solicitud que no se convierte en cliente.

**Por qué el alta aceptada se borra:** los datos ya viven en la ficha. Guardar también la solicitud sería una copia
de datos personales sin finalidad propia.

**Copias de seguridad:** lo que se borra de la base sigue en las copias hasta que caducan. Con 30 días de rotación,
un dato borrado desaparece del todo como mucho 30 días después. Si alguna vez se restaura una copia, la purga
vuelve a pasar sola por los plazos (`purgarAltas`, `purgarCaducadas`) y borra de nuevo lo caducado. Lo borrado
a mano (un alta descartada) puede reaparecer tras una restauración, pero vuelve a borrarse a los 30 días de su
envío.

## 3. Cómo cumple el enlace de alta

- **Base legal:** medidas precontractuales a petición del interesado y ejecución del contrato (RGPD art. 6.1.b). No
  hace falta casilla de consentimiento. Si el cliente es una sociedad, su CIF y su razón social no son datos
  personales; sí lo son el nombre, el correo y el teléfono de quien firma, y todo lo de un autónomo.
- **Información (art. 13):** el formulario lleva un texto corto (responsable, finalidad, base, plazos,
  destinatarios y derechos) con enlace a la política de privacidad.
- **Minimización:** los mismos campos que la ficha de cliente; nada más (ni DNI de quien firma, ni cuenta bancaria).
- **Seguridad:**
  - El enlace lleva un código aleatorio de 256 bits. En la base solo se guarda su huella (SHA-256): ni con una
    copia de la base se pueden reconstruir los enlaces.
  - Sirve una sola vez y caduca a los 7 días. La página no muestra ningún dato guardado: quien consiga el enlace
    no puede leer nada.
  - La página no carga nada de terceros, va con `Referrer-Policy: no-referrer`, fuera de buscadores
    (`noindex`) y de la caché del service worker.
  - Hay un límite de envíos por IP, solo en memoria. Todo se valida en el servidor.
- **Aviso al equipo:** un correo sin datos personales («ha llegado un alta»); los datos solo se ven en el admin.
- **IA:** estos datos no pasan nunca por la IA del generador.
- **Transferencia:** Iberium Group LLC accede desde EE. UU.; ya lo cubre la política («Transferencias
  internacionales»).

## 4. Preguntas para los asesores

1. ¿Vale la regla de 6 años desde el fin de la relación para la ficha de cliente, con bloqueo (LOPDGDD art. 32)
   durante ese tiempo? ¿Obliga el Código de Comercio a una LLC de EE. UU. sin establecimiento en España?
2. ¿12 meses para quien nunca llega a contratar?
3. ¿Es suficiente el texto informativo del formulario de alta?
4. ¿Es aceptable una rotación de 30 días para las copias de seguridad?

## 5. Pendiente

- **Antes de mandar el primer enlace a un cliente real:** migración y copias automáticas de la base (decisión del
  24 de noviembre: no meter datos reales de clientes sin copia). Las copias diarias llegan a finales de diciembre de
  2026 o principios de 2027; hasta entonces el admin lo recuerda encima del botón «Crear enlace». Al activarlas,
  poner `copiasSeguridad` en `true` en `lib/privacidad-estado.ts` (con el texto exacto) y actualizar esta tabla.
- ~~Programar la purga diaria~~ Hecho el 3 de diciembre de 2026: la hace el propio servidor un minuto después de
  arrancar y cada 6 horas (`instrumentation.ts` → `lib/purga/programada.ts`), sin depender de que alguien use el
  admin o la web. Comprobado en producción el mismo día (línea `[purga] hecha: …` en los registros de Easypanel);
  `purgaReservasProgramada` en `true`, así que la política ya dice que el borrado es diario y automático.
- Bloqueo y borrado de las fichas de cliente (propuesta de la tabla): se construye cuando los asesores confirmen
  los plazos. Hasta entonces el generador no borra fichas ni documentos solo.

/**
 * Esquema de la base de datos, por versiones. Se aplican solas, en orden, la
 * primera vez que la web abre la base (ver `index.ts`). Una migración ya
 * aplicada NO se edita: los cambios van en una nueva, al final de la lista.
 */
export type Migracion = { id: string; sql: string }

export const migraciones: Migracion[] = [
  {
    id: "001-reservas",
    sql: `
      -- Ajustes de la agenda: una sola fila (id = 1).
      create table ajustes (
        id               smallint primary key default 1 check (id = 1),
        duracion_min     smallint not null default 15  check (duracion_min between 5 and 240),
        margen_min       smallint not null default 0   check (margen_min between 0 and 120),
        antelacion_horas smallint not null default 12  check (antelacion_horas between 0 and 720),
        ventana_dias     smallint not null default 21  check (ventana_dias between 1 and 120),
        -- Nace cerrada: no se aceptan reservas hasta que alguien la abra en el admin.
        activo           boolean  not null default false
      );
      insert into ajustes default values;

      -- Horario semanal: tramos en los que se aceptan llamadas (hora de Madrid, en minutos desde las 00:00).
      create table franjas (
        id         serial primary key,
        dia_semana smallint not null check (dia_semana between 1 and 7),
        inicio_min smallint not null check (inicio_min between 0 and 1439),
        fin_min    smallint not null check (fin_min between 1 and 1440),
        check (fin_min > inicio_min)
      );

      -- Días u horas en los que no se puede reservar (vacaciones, imprevistos...).
      create table bloqueos (
        id     serial primary key,
        desde  timestamptz not null,
        hasta  timestamptz not null,
        motivo text not null default '',
        check (hasta > desde)
      );

      -- Reservas. Datos personales: se borran a los 30 días de la llamada (ver purgarCaducadas).
      create table reservas (
        id          uuid primary key default gen_random_uuid(),
        inicio      timestamptz not null,
        fin         timestamptz not null,
        nombre      text not null,
        email       text not null,
        telefono    text,
        mensaje     text,
        estado      text not null default 'confirmada' check (estado in ('confirmada', 'cancelada')),
        -- Secreto del enlace para que el cliente cancele o cambie su cita.
        token       text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
        creada_en   timestamptz not null default now(),
        cancelada_en timestamptz,
        check (fin > inicio),
        -- La base impide por sí sola dos reservas confirmadas a la misma hora,
        -- aunque dos personas pulsen "reservar" a la vez.
        exclude using gist (tstzrange(inicio, fin) with &&) where (estado = 'confirmada')
      );
      create index reservas_inicio_idx on reservas (inicio);
    `,
  },
  {
    id: "002-visibilidad-y-huecos-cerrados",
    sql: `
      -- Porcentaje de huecos de cada día que se enseñan al cliente (100 = todos) y
      -- semilla del reparto: con otra semilla se esconden otros huecos.
      alter table ajustes
        add column visibilidad_pct     smallint not null default 100 check (visibilidad_pct between 10 and 100),
        add column visibilidad_semilla integer  not null default 1;

      -- Huecos cerrados a mano desde el calendario del admin. No llevan datos personales.
      create table huecos_cerrados (
        inicio timestamptz primary key
      );
    `,
  },
  {
    id: "003-huecos-ocupados-aparentes",
    sql: `
      -- Huecos que el admin marca a mano como "ocupados": el cliente los ve apagados
      -- y no los puede elegir, como si ya tuvieran reserva. Comparten tabla con los
      -- cerrados (que el cliente no ve) y se distinguen por esta columna.
      alter table huecos_cerrados
        add column aparente boolean not null default false;
    `,
  },
  {
    id: "004-contratos-y-presupuestos",
    sql: `
      -- Generador de contratos y presupuestos del admin. Este repositorio es público:
      -- aquí solo va la estructura; los textos de las cláusulas y los datos de los
      -- clientes viven únicamente en la base.

      -- Clientes. Solo se registran quienes contratan para su actividad económica
      -- (la base lo exige): Propus no contrata con consumidores.
      create table clientes (
        id                  uuid primary key default gen_random_uuid(),
        tipo_persona        text not null check (tipo_persona in ('sociedad', 'persona_fisica')),
        nombre_fiscal       text not null check (length(btrim(nombre_fiscal)) > 0),
        nombre_comercial    text not null default '',
        nif                 text not null check (length(btrim(nif)) > 0),
        direccion           text not null default '',
        codigo_postal       text not null default '',
        municipio           text not null default '',
        provincia           text not null default '',
        pais                text not null default 'España',
        email               text not null default '',
        telefono            text not null default '',
        representante       text not null default '',
        cargo_representante text not null default '',
        -- Declaración de que contrata en el ejercicio de su actividad económica...
        actividad_economica boolean not null default false,
        -- ...y dato objetivo que la respalda (CIF, registro turístico, colegiado, alta de actividad).
        dato_actividad      text not null default '',
        notas               text not null default '',
        creado_por          text not null check (creado_por in ('Xexu', 'Jesús')),
        creado_en           timestamptz not null default now(),
        actualizado_en      timestamptz not null default now(),
        check (actividad_economica),
        check (tipo_persona = 'sociedad' or length(btrim(dato_actividad)) > 0)
      );
      create unique index clientes_nif_idx on clientes (upper(btrim(nif)));

      -- Biblioteca de cláusulas. El texto lo redactan o validan los asesores y se
      -- guarda aquí (no en el código). Cada cambio de texto es una versión nueva.
      create table clausulas (
        id            uuid primary key default gen_random_uuid(),
        codigo        text not null check (codigo ~ '^[A-Z]{2,5}-[0-9]{2}$'),
        version       integer not null default 1 check (version >= 1),
        titulo        text not null,
        texto         text not null default '',
        estado        text not null default 'borrador' check (estado in ('borrador', 'validada', 'retirada')),
        validada_por  text not null default '',
        validada_en   date,
        creado_en     timestamptz not null default now(),
        unique (codigo, version),
        check (estado <> 'validada' or (length(btrim(validada_por)) > 0 and validada_en is not null))
      );

      -- Plantillas: qué cláusulas (por código, en orden) lleva cada tipo de documento y servicio.
      create table plantillas (
        id        uuid primary key default gen_random_uuid(),
        nombre    text not null unique,
        tipo      text not null check (tipo in ('presupuesto', 'contrato', 'encargo_tratamiento')),
        servicio  text not null check (servicio in ('autoclinic', 'facturia', 'ruralprop', 'diseno_web', 'otro')),
        codigos   text[] not null default '{}',
        activa    boolean not null default true,
        creada_en timestamptz not null default now()
      );

      -- Numeración: una secuencia común; el número visible (P-2026-0007…) lo monta la aplicación.
      create sequence documentos_secuencia;

      -- Documentos (presupuestos y contratos).
      create table documentos (
        id               uuid primary key default gen_random_uuid(),
        cliente_id       uuid not null references clientes (id) on delete restrict,
        tipo             text not null check (tipo in ('presupuesto', 'contrato', 'encargo_tratamiento')),
        servicio         text not null check (servicio in ('autoclinic', 'facturia', 'ruralprop', 'diseno_web', 'otro')),
        numero           text not null unique,
        titulo           text not null default '',
        estado           text not null default 'borrador'
                           check (estado in ('borrador', 'enviado', 'aceptado', 'firmado', 'rechazado', 'caducado', 'anulado')),
        version_actual   integer not null default 1 check (version_actual >= 1),
        -- Documento del que nace este (p. ej. el contrato que sale de un presupuesto aceptado).
        origen_id        uuid references documentos (id) on delete set null,
        valido_hasta     date,
        creado_por       text not null check (creado_por in ('Xexu', 'Jesús')),
        creado_en        timestamptz not null default now(),
        actualizado_en   timestamptz not null default now(),
        enviado_en       timestamptz,
        aceptado_en      timestamptz,
        firmado_en       timestamptz,
        cerrado_en       date,
        -- Fecha a partir de la cual se puede borrar (ver docs internos: 6 años en lo firmado,
        -- 12 meses en presupuestos no aceptados, 30 días en borradores). Solo se calcula: no
        -- se borra nada solo hasta que los asesores confirmen los plazos.
        conservar_hasta  date
      );
      create index documentos_cliente_idx on documentos (cliente_id);
      create index documentos_estado_idx on documentos (estado);

      -- Historial de versiones: cada guardado es una fila nueva; las anteriores no se tocan.
      create table documento_versiones (
        id            uuid primary key default gen_random_uuid(),
        documento_id  uuid not null references documentos (id) on delete cascade,
        numero        integer not null check (numero >= 1),
        -- Cláusulas elegidas (por id y versión), variables, importes y notas.
        contenido     jsonb not null default '{}'::jsonb,
        asistida_ia   boolean not null default false,
        nota_cambio   text not null default '',
        hecho_por     text not null check (hecho_por in ('Xexu', 'Jesús')),
        creado_en     timestamptz not null default now(),
        unique (documento_id, numero)
      );

      -- Registro de lo que pasa con cada documento (cambios de estado, envíos, firmas).
      create table documento_eventos (
        id            bigserial primary key,
        documento_id  uuid not null references documentos (id) on delete cascade,
        evento        text not null,
        detalle       text not null default '',
        hecho_por     text not null check (hecho_por in ('Xexu', 'Jesús')),
        creado_en     timestamptz not null default now()
      );
      create index documento_eventos_doc_idx on documento_eventos (documento_id, creado_en);

      -- Archivo por cliente: PDF generados, contratos firmados, facturas y otros. Los PDF
      -- viven en la propia base (sin almacenamiento externo). La huella detecta cambios.
      create table archivos (
        id            uuid primary key default gen_random_uuid(),
        cliente_id    uuid not null references clientes (id) on delete restrict,
        documento_id  uuid references documentos (id) on delete set null,
        version_id    uuid references documento_versiones (id) on delete set null,
        tipo          text not null check (tipo in ('pdf_generado', 'pdf_firmado', 'factura', 'otro')),
        nombre        text not null check (length(btrim(nombre)) > 0),
        mime          text not null default 'application/pdf',
        bytes         integer not null check (bytes > 0 and bytes <= 10485760),
        huella        text not null check (length(huella) = 64),
        datos         bytea not null,
        subido_por    text not null check (subido_por in ('Xexu', 'Jesús')),
        creado_en     timestamptz not null default now(),
        conservar_hasta date
      );
      create index archivos_cliente_idx on archivos (cliente_id);
      create index archivos_documento_idx on archivos (documento_id);
    `,
  },
  {
    id: "005-historial-de-clientes",
    sql: `
      -- Quién hizo cada cambio en un cliente (el admin es una cuenta compartida). El
      -- detalle lista QUÉ campos cambiaron, nunca sus valores: no se duplican datos personales.
      create table cliente_eventos (
        id          bigserial primary key,
        cliente_id  uuid not null references clientes (id) on delete cascade,
        evento      text not null,
        detalle     text not null default '',
        hecho_por   text not null check (hecho_por in ('Xexu', 'Jesús')),
        creado_en   timestamptz not null default now()
      );
      create index cliente_eventos_cliente_idx on cliente_eventos (cliente_id, creado_en);
    `,
  },
  {
    id: "006-historial-de-clausulas",
    sql: `
      -- Quién creó, editó, validó o retiró cada cláusula, y cuándo. El texto de la
      -- cláusula vive en "clausulas"; aquí solo el rastro de lo que se hizo.
      create table clausula_eventos (
        id           bigserial primary key,
        clausula_id  uuid not null references clausulas (id) on delete cascade,
        evento       text not null,
        detalle      text not null default '',
        hecho_por    text not null check (hecho_por in ('Xexu', 'Jesús')),
        creado_en    timestamptz not null default now()
      );
      create index clausula_eventos_clausula_idx on clausula_eventos (clausula_id, creado_en);

      -- Una sola versión en borrador por código: así no hay dos textos "pendientes" a la vez.
      create unique index clausulas_un_borrador_idx on clausulas (codigo) where estado = 'borrador';
    `,
  },
  {
    id: "007-plantillas-con-contenido",
    sql: `
      -- Una plantilla guarda, además de las cláusulas (por código), lo que se rellena de
      -- entrada: importes, datos de las cláusulas (variables), notas e IVA. Nunca datos de un
      -- cliente: el contenido de un documento no lleva datos del cliente (se insertan al montar).
      alter table plantillas
        add column contenido jsonb not null default '{}'::jsonb;
    `,
  },
  {
    id: "008-altas-de-clientes",
    sql: `
      -- Altas de clientes por enlace: el admin crea un enlace de un solo uso y el cliente rellena
      -- sus datos. Datos personales: un enlace sin usar se borra al caducar (7 días) y un alta
      -- enviada que nadie revisa, a los 30 días del envío (ver purgarAltas y
      -- docs/legal/conservacion-clientes-y-altas.md). Al aceptarla, los datos pasan a "clientes"
      -- y la fila se borra. Del enlace solo se guarda la huella (SHA-256), nunca el enlace.
      create table altas_cliente (
        id          uuid primary key default gen_random_uuid(),
        huella      text not null unique check (huella ~ '^[0-9a-f]{64}$'),
        -- Para quién es (lo escribe el admin; no lo ve el cliente).
        nota        text not null default '' check (length(nota) <= 80),
        creado_por  text not null check (creado_por in ('Xexu', 'Jesús')),
        creado_en   timestamptz not null default now(),
        caduca_en   timestamptz not null,
        enviado_en  timestamptz,
        datos       jsonb,
        check ((enviado_en is null) = (datos is null))
      );
      create index altas_cliente_caduca_idx on altas_cliente (caduca_en);
      create index altas_cliente_enviado_idx on altas_cliente (enviado_en);
    `,
  },
]

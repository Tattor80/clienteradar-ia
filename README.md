# ClienteRadar IA

CRM social con captación de leads, bandeja de entrada, scoring, oportunidades y publicación en redes. La aplicación usa Next.js, PostgreSQL y Prisma. El servicio Python de WhatsApp se mantiene separado y se comunica con este CRM mediante un webhook autenticado.

## Qué incluye

- Contactos, interacciones, oportunidades, tareas, campañas e informes.
- Análisis de mensajes con IA, temperatura del lead y sugerencia de respuesta.
- Publicación inmediata o programada en Facebook e Instagram.
- Respuestas manuales desde la bandeja a mensajes y comentarios de Meta.
- Integración con WhatsApp a través de Chatwoot, incluida la respuesta desde ClienteRadar.
- Conexión OAuth de LinkedIn; todavía no incluye publicación ni respuestas en LinkedIn.
- Webhook genérico por organización para conectar otros canales o automatizaciones.

> La integración está implementada, pero Meta, Chatwoot y los envíos reales necesitan credenciales, permisos y una URL HTTPS accesible. Hasta completar esa configuración y probarla con cuentas de prueba, no deben considerarse activados.

## Requisitos

- Node.js compatible con Next.js 16.2.7 y npm.
- PostgreSQL.
- Una base de datos de desarrollo o una copia controlada para aplicar la migración.

## Instalación

```bash
npm install
copy .env.example .env
```

Completá `.env` con la base y los secretos. Generá valores independientes para `AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `INTERNAL_API_SECRET` y `CRON_SECRET`; no uses los textos de ejemplo en producción.

`TOKEN_ENCRYPTION_KEY` debe ser una clave hexadecimal de 32 bytes. Podés generarla con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generá el cliente de Prisma y aplicá las migraciones de forma controlada:

```bash
npm run db:generate
npm run db:migrate
```

La migración `20261217113000_social_integrations` añade, entre otros cambios, una restricción única para los identificadores externos de las interacciones. Antes de aplicarla a una base existente, hacé una copia de seguridad y revisá posibles duplicados históricos. No ejecutes el seed sobre una base con datos reales.

Arranque local:

```bash
npm run dev
```

La aplicación queda disponible en `http://localhost:3000` salvo que indiques otro puerto. `dev` y `build` usan Webpack deliberadamente por compatibilidad con este entorno.

### Arranque de esta copia con PostgreSQL portable

Esta copia incluye **PostgreSQL 17.12** en `../../database/pgsql` y sus datos en `../../database/data`. La base se llama `clienteradar` y escucha únicamente en `localhost:5433`.

Al ejecutar `arrancar-clienteradar.bat`, el lanzador:

1. Comprueba Node.js, npm, `.env` y las dependencias.
2. Busca un puerto libre entre 3000 y 3010.
3. Comprueba PostgreSQL y lo inicia si está detenido.
4. Arranca Next.js y muestra la URL exacta en consola.
5. Al cerrar el CRM, detiene la base únicamente si fue el lanzador quien la inició.

La base portable usa autenticación `trust` únicamente para conexiones locales. Es una configuración de desarrollo: no expongas el puerto 5433 ni reutilices esta configuración en producción.

La base se creó vacía, sin ejecutar el seed. Como este repositorio solo contiene la migración incremental `20261217113000_social_integrations` y no una migración inicial, el esquema de esta base nueva se creó con `prisma db push`; después se marcó esa migración como incorporada. Esta operación de baseline corresponde solo a la base local nueva. Para otras bases existentes, seguí el procedimiento controlado de migración y copia de seguridad descrito arriba.

#### Cuenta administradora local

- Correo: `admin@clienteradar.local`.
- Rol: `owner`, con permisos máximos.
- Organización: `ClienteRadar Local`.
- La contraseña no se guarda en la documentación; utilizá la credencial facilitada al crear la cuenta o cambiala desde la configuración.

El inicio de sesión y la carga del Dashboard se verificaron en navegador el 18 de diciembre de 2026. Si el navegador autocompleta otro correo, reemplazalo explícitamente por `admin@clienteradar.local`.

## Variables de entorno

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión PostgreSQL de ClienteRadar. |
| `NEXTAUTH_URL` | URL base de la aplicación; en producción debe ser la HTTPS pública. |
| `AUTH_SECRET` | Firma de autenticación y estados OAuth. |
| `TOKEN_ENCRYPTION_KEY` | Cifrado AES-256-GCM de los tokens sociales nuevos. |
| `INTERNAL_API_SECRET` | Autenticación del análisis interno iniciado por los webhooks. |
| `CRON_SECRET` | Autenticación del proceso que publica contenido programado. |
| `OPENAI_API_KEY` | Análisis, sugerencias y demás funciones de IA. |
| `RESEND_API_KEY`, `RESEND_FROM` | Envío opcional de correos. |
| `META_APP_ID`, `META_APP_SECRET` | Aplicación de Meta para OAuth, publicación y firma del webhook. |
| `META_WEBHOOK_VERIFY_TOKEN` | Verificación inicial del webhook de Meta. |
| `META_GRAPH_VERSION` | Versión de Graph API; el ejemplo usa `v21.0`. |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | Conexión OAuth opcional de LinkedIn. |
| `HUNTER_API_KEY` | Enriquecimiento opcional de contactos. |

Nunca publiques el archivo `.env`. Cambiar `TOKEN_ENCRYPTION_KEY` sin conservar la anterior impide descifrar los tokens guardados con esa clave.

## Conectar Facebook e Instagram

1. Creá o configurá una aplicación en Meta for Developers.
2. Configurá los productos y permisos necesarios para páginas, publicación de Instagram, mensajes y comentarios. La app solicita `pages_messaging`, `pages_manage_posts`, `pages_manage_engagement`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_messages` e `instagram_manage_comments`.
3. Registrá esta URL de redirección OAuth, sustituyendo el dominio:

   ```text
   https://tu-dominio.com/api/auth/social/meta/callback
   ```

4. Configurá el webhook de Meta con:

   ```text
   URL: https://tu-dominio.com/api/webhooks/meta
   Verify token: el valor de META_WEBHOOK_VERIFY_TOKEN
   ```

5. Suscribí los eventos de mensajes, comentarios y feed que vayas a utilizar.
6. En ClienteRadar, abrí **Ajustes → Cuentas sociales → Conectar Facebook / Instagram**.

La cuenta de Instagram debe ser profesional y estar vinculada a una página de Facebook. Meta puede exigir revisión de la aplicación y permisos avanzados fuera de las cuentas de prueba.

## Publicar y programar

Desde **Publicaciones**, creá el contenido, seleccioná una cuenta conectada y completá los campos necesarios. Las URLs de imagen o vídeo deben ser HTTPS públicas y accesibles por los servidores de Meta; una URL de `localhost` no sirve para publicar medios.

Formatos admitidos inicialmente:

| Canal | Formatos |
|---|---|
| Facebook | Texto, enlace, imagen y vídeo. |
| Instagram | Imagen, vídeo/reel e historia de imagen. |

Carruseles, historias de vídeo y otras combinaciones no admitidas devuelven un error explícito. No se marcan como publicadas si Meta no confirma la operación. Los reels y vídeos de Instagram pueden permanecer en proceso mientras Meta termina de preparar el contenedor.

- **Publicar ahora** usa `POST /api/publications/:id/publish`.
- **Programada** guarda la fecha y espera al proceso de publicaciones pendientes.
- El detalle muestra el error o el enlace externo cuando está disponible.

### Proceso de publicaciones programadas

Configurá un programador externo para llamar cada pocos minutos a:

```text
POST https://tu-dominio.com/api/cron/publish-scheduled
x-cron-secret: <CRON_SECRET>
```

Ejemplo:

```bash
curl -X POST "https://tu-dominio.com/api/cron/publish-scheduled" -H "x-cron-secret: TU_CRON_SECRET"
```

La llamada procesa como máximo 25 publicaciones vencidas por ejecución. El reclamo de estado evita que dos procesos publiquen el mismo registro simultáneamente. No expongas este endpoint sin el secreto.

## Bandeja, leads y respuestas

Los webhooks crean o actualizan contactos, guardan las interacciones y evitan duplicados por identificador externo. Las entradas se analizan de forma asíncrona para alimentar el scoring y la sugerencia de respuesta.

Desde la bandeja se puede responder manualmente a:

- Mensajes directos de Instagram y Facebook.
- Comentarios de Instagram y Facebook.
- Conversaciones de WhatsApp sincronizadas mediante Chatwoot.

La respuesta sale por la API del canal, queda registrada como interacción saliente y marca la entrada como gestionada. Las restricciones del canal —por ejemplo, las ventanas de atención de mensajería— siguen aplicando.

## WhatsApp con Chatwoot y el agente Python

### 1. Guardar la conexión en ClienteRadar

En **Ajustes → Cuentas sociales → Configurar WhatsApp mediante Chatwoot**, introducí:

- URL HTTPS de Chatwoot.
- ID numérico de la cuenta de Chatwoot.
- Token de API del perfil.

El token se cifra antes de guardarse y no se devuelve al navegador. El ID de cuenta permite asociar los eventos que envía el agente.

### 2. Configurar el servicio Python

En el `.env` del agente, además de sus variables de Chatwoot, completá:

```bash
CRM_WEBHOOK_URL=https://tu-dominio.com/api/webhooks/slug-de-la-organizacion
CRM_WEBHOOK_SECRET=secreto-del-webhook-de-la-organizacion
```

El slug y el secreto corresponden al webhook inbound de la organización en ClienteRadar. El agente envía entradas y salidas con el canal `whatsapp`, el contacto, el ID de conversación y el ID de cuenta de Chatwoot. Si el CRM no está disponible, el fallo queda registrado pero no interrumpe la atención de WhatsApp.

Chatwoot debe seguir enviando `message_created` al webhook del agente. No apuntes ese webhook directamente a ClienteRadar: el agente es quien traduce y sincroniza el evento.

## Webhook genérico por organización

Endpoint:

```text
POST https://tu-dominio.com/api/webhooks/:orgSlug
Authorization: Bearer <webhookSecret>
Content-Type: application/json
```

Ejemplo de cuerpo:

```json
{
  "channel": "whatsapp",
  "content": "Quiero conocer precios",
  "direction": "inbound",
  "contactHandle": "+34000000000",
  "contactName": "Contacto de prueba",
  "externalId": "canal:mensaje-123",
  "conversationExternalId": "conversacion-45",
  "accountExternalId": "1",
  "publicationId": "id-opcional-de-clienteradar"
}
```

`channel`, `content` y un Bearer válido son imprescindibles. `externalId` permite deduplicar. `publicationId`, si se informa, debe pertenecer a la misma organización.

## Seguridad

- Los webhooks de Meta exigen `X-Hub-Signature-256` válido.
- Los estados OAuth están firmados, asociados a la organización y caducan.
- Los webhooks por organización y los procesos internos usan secretos independientes.
- Las consultas de publicación y respuesta comprueban la organización del usuario.
- Los errores de publicación quedan visibles; no se simulan integraciones exitosas.

Usá HTTPS, restringí el acceso a la base y rotá los secretos si se exponen. Antes de producción conviene añadir protección de infraestructura y límites de petición en el proxy o plataforma.

## Comprobaciones

```bash
npm run lint
npm test -- --run
npm run build
```

Las pruebas unitarias usan dobles para Prisma y las APIs externas: no publican contenido, no envían mensajes ni consumen tokens de IA. Para verificar el circuito real hace falta una base aislada y cuentas de prueba de Meta y Chatwoot.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Memoria durable del proyecto ClienteRadar IA

Actualizada el 18 de diciembre de 2026. Este archivo conserva decisiones y estado para futuras sesiones. No guarda contraseñas, tokens ni secretos.

## Ubicaciones y límites de trabajo

- Espacio de trabajo: `C:\Users\jose\Desktop\CRM RRSS\CRM RRSS`.
- CRM: `C:\Users\jose\Desktop\CRM RRSS\CRM RRSS\social_crm_agents_pack\clienteradar-ia`.
- Agente Python: `C:\Users\jose\Desktop\CRM RRSS\CRM RRSS\crm_whatsapp_source`.
- PostgreSQL portable: `C:\Users\jose\Desktop\CRM RRSS\CRM RRSS\database`.
- No modificar las copias originales `C:\Users\jose\Desktop\CRM RRSS\social_crm_agents_pack` ni `C:\Users\jose\Desktop\crm whatsapp`.
- Trabajar solo sobre las copias indicadas. No usar subagentes salvo petición explícita del usuario.
- No leer ni exponer `.env`, tokens o contraseñas. `.env.example` sí se puede consultar.

## Arquitectura acordada

- ClienteRadar es la interfaz comercial y PostgreSQL su única fuente de datos comerciales.
- El agente Python permanece como servicio independiente de WhatsApp mediante Chatwoot; no se fusionan interfaces ni bases de datos.
- La sincronización Python → CRM usa el webhook autenticado por organización.
- Las respuestas de Meta se envían manualmente desde la bandeja, aprovechando la sugerencia de IA. WhatsApp conserva la atención automática del agente y la intervención humana por Chatwoot.
- No publicar, desplegar ni activar servicios externos sin autorización explícita.

## Base y arranque local

- PostgreSQL portable 17.12: binarios en `../../database/pgsql`, datos en `../../database/data` y log en `../../database/postgres.log`.
- Base `clienteradar`, solo `localhost:5433`, autenticación `trust` exclusivamente para desarrollo local. No exponer ese puerto.
- `arrancar-clienteradar.bat` comprueba requisitos, elige un puerto libre entre 3000 y 3010, inicia PostgreSQL si hace falta y arranca Next.js. Detiene la base al salir solo si el propio lanzador la inició.
- Cuenta local `admin@clienteradar.local`, rol `owner`, organización `ClienteRadar Local`. La contraseña no se persiste aquí.
- No se ejecutó el seed ni se crearon datos comerciales de demostración.
- El repositorio solo trae la migración incremental `20261217113000_social_integrations`, sin migración inicial. En esta base vacía se aplicó `prisma db push` y después se marcó la migración como incorporada. No repetir ese baseline indiscriminadamente en bases existentes.
- Para una base existente: respaldar, revisar duplicados históricos de `Interaction.externalId` por organización y aplicar la migración de forma controlada.

## Integraciones implementadas

- `src/services/meta.service.ts`: publicación Graph API, contenedores de Instagram, espera de reels/vídeos, permalinks y respuestas.
- `src/services/publication.service.ts`: publicación inmediata/programada, reclamación atómica, intentos, estados y errores.
- `src/services/reply.service.ts`: respuestas de Meta y Chatwoot, registro saliente y gestión de la entrada.
- Formatos iniciales: Facebook texto/enlace/imagen/vídeo; Instagram imagen/vídeo/reel/historia de imagen. Lo no admitido devuelve error, nunca éxito simulado.
- URLs de medios deben ser HTTPS públicas; `localhost` no sirve para los servidores de Meta.
- `src/app/api/webhooks/meta/route.ts`: HMAC obligatorio, deduplicación, contactos y atribución a publicación.
- `src/app/api/webhooks/[orgSlug]/route.ts`: Bearer por organización, contactos, conversaciones, deduplicación y análisis posterior.
- `src/app/api/interactions/[id]/reply/route.ts`: respuestas desde ClienteRadar.
- `src/app/api/cron/publish-scheduled/route.ts`: publicación programada protegida con `x-cron-secret`, máximo 25 registros por ejecución.
- `src/agente/crm.py` en el agente Python transforma eventos Chatwoot, incluye entrada/salida y evita que un fallo del CRM interrumpa WhatsApp.

## Seguridad

- Tokens nuevos cifrados con AES-256-GCM en `src/lib/secrets.ts`.
- OAuth `state` firmado, asociado a la organización y con caducidad.
- Firma Meta `X-Hub-Signature-256` obligatoria.
- Secretos separados para webhooks, procesos internos y cron.
- Consultas de publicación y respuesta validan la organización del usuario.

## Verificaciones realizadas

- ClienteRadar: 46 pruebas en 5 archivos, lint sin errores y build de producción correcto.
- Agente Python: 106 pruebas correctas; una advertencia de deprecación de Starlette.
- Acceso y registro revisados en escritorio y móvil, sin errores de consola, 404 ni overflow horizontal.
- El 18 de diciembre se verificó el inicio de sesión real de `admin@clienteradar.local` y la carga del Dashboard.
- Los servidores web de verificación se detuvieron; no dejar procesos de desarrollo iniciados por herramientas al terminar una sesión.

## Pendiente real

- Meta y Chatwoot no están conectados a cuentas reales; las APIs externas se probaron con dobles, no con publicaciones o mensajes reales.
- No se ha desplegado ni publicado el sitio.
- No se hizo una revisión visual completa de todas las páginas internas; el Dashboard sí se comprobó tras el inicio de sesión real.
- Siguiente validación recomendada: cuentas de prueba de Meta y Chatwoot, circuito real de publicación, captación y respuesta, y revisión de permisos de Meta.
- LinkedIn conserva conexión OAuth, pero no publicación ni respuestas directas.

## Comandos de control

```bash
npm run lint
npm test -- --run
npm run build
```

En `crm_whatsapp_source`:

```bash
"venv/Scripts/python.exe" -m pytest
```


# Plataforma CIMA

**Conexión Inteligente por el Magdalena Caldense** — Aplicación web progresiva (PWA) *offline-first*, *mobile-first* y accesible (WCAG 2.2 AA) orientada al apoyo de comunidades rurales, organizaciones y equipos técnicos en **Samaná, Norcasia, Victoria y La Dorada (Caldas, Colombia)**.

## Problema

Las comunidades y organizaciones del Magdalena Caldense enfrentan brechas de conectividad intermitente, dispersión de fuentes ambientales y climáticas, y lenguajes técnicos difíciles de interpretar en campo. Además, el manejo de saberes y sitios bioculturales requiere controles estrictos de soberanía de datos para evitar exposiciones no autorizadas.

## Alcance

- **Visor cartográfico offline (MapLibre GL JS)**: mapa base raster de **OpenStreetMap** (`© OpenStreetMap contributors`) debajo de las capas GeoJSON locales, cacheo *runtime* de teselas visitadas en `public/sw.js` (`cima-osm-tiles-v1`, tope de 500 teselas) y botón **"Precargar esta zona"** limitado a zoom `9–12` (respetando la política de uso de OSM), marcadores de notas guardadas con *popup* (respetando roles y consentimiento), modo **"Agregar nota"** para fijar un punto real `(lng/lat)` en el mapa, y comparación de cobertura entre dos fechas (`2024-08` vs `2026-03`) con aviso explícito de **"Asociación, no causalidad"**.
- **Selector de municipio persistente**: Samaná (cobertura completa de demostración), Norcasia, Victoria y La Dorada (cobertura mínima de demostración), con caché selectiva por municipio en `cima-data-v1`.
- **Asistente territorial con evidencia (RAG + Anexo B)**: corpus cerrado con citas trazables y validación en código, recuperación BM25 simplificada con sinónimos, abstención ante falta de soporte o inyección de *prompt*, y cálculo documentado de nivel de confianza (`Baja` / `Media` / `Alta`).
- **Traductor y glosario territorial (C3)**: glosario de 32 términos, plantillas deterministas (índice, probabilidad, alerta y mapa de cambio) que preservan unidad, escala, periodo, incertidumbre, limitaciones y aviso `"No usar para…"`, e interruptor individual **Cotidiano / Técnico** en cada respuesta.
- **Captura offline y sincronización real (C4)**: Dexie v2 (`notas`, `respuestas`, `outbox`, `auditoria`) con migración desde v1, botón **"Guardar para después"**, pantalla `/notas`, `POST /api/sync/batch` idempotente por `opId`, reintentos con *backoff*, resolución explícita de conflictos HTTP 409 y purga de datos comunitarios/restringidos al cerrar sesión.
- **Gobernanza y roles**: matriz centralizada `puede(rol, accion, claseDeDato)` para `visitante`, `lider_productor`, `organizacion` y `administrador` (en ambiente autorizado), con aislamiento de capas restringidas desde la capa de datos y caché.

## Arquitectura

- **Framework**: Next.js 15 (App Router) + TypeScript estricto + Tailwind CSS 4.
- **Cartografía**: MapLibre GL JS con *worker* local (`public/maplibre-gl-worker.js`) y estilo local en JS.
- **Estado y almacenamiento local**: Zustand (`cima-auth`, `cima-territorio`) + Dexie / IndexedDB (`cima-notes` v2, `cima-historial`, `cima-audit`).
- **PWA**: `src/app/manifest.ts` (`/manifest.webmanifest`), iconos PNG (`192`, `512` y `maskable`) generados con `scripts/generate-pwa-icons.mjs`, y Service Worker manual (`public/sw.js`, cachés `cima-v4`, `cima-data-v1` y `cima-osm-tiles-v1` con tope de 500 teselas OSM visitadas).
- **Pruebas**: Vitest (pruebas unitarias) + Playwright y `@axe-core/playwright` (pruebas E2E y accesibilidad WCAG 2.2 AA).

## Instalación

Requisitos: Node.js `22.12.0` (definido en `.nvmrc` y `package.json#engines`) y npm `>=10`.

```bash
nvm use
npm ci
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Para regenerar los iconos PNG:

```bash
node scripts/generate-pwa-icons.mjs
```

## Reproducir desde un entorno limpio

Sigue estos pasos exactos en una carpeta nueva para reproducir la compilación, las pruebas unitarias, las pruebas E2E/accesibilidad y el modo demostración:

```bash
git clone https://github.com/julianamoreno05/Plataforma_CIMA.git
cd Plataforma_CIMA
nvm use
npm ci
npm run verify
npx playwright install
npx playwright test
npm run demo
```

### Gestión de secretos

- **Qué NO se sube al repositorio**: archivos `.env`, `.env.local`, `.env.*.local`, claves API, tokens de acceso, contraseñas reales, certificados (`*.pem`) ni conjuntos de datos comunitarios o restringidos reales. Todos los archivos `.env*` están excluidos en `.gitignore` salvo `.env.example`.
- **Variable `AUTH_SECRET`**: clave secreta (**OBLIGATORIA en producción**, mínimo **32 caracteres**) usada en el servidor para firmar y verificar los JWT de sesión (`HS256`). En producción (`NODE_ENV=production`) **no existe secreto de respaldo**: si falta o tiene menos de 32 caracteres, las rutas protegidas y de autenticación responden HTTP `500` y `docker compose` falla al arrancar. En desarrollo y pruebas unitarias (`NODE_ENV !== "production"`) se usa un valor de demostración con advertencia en consola. Nunca subas el secreto real al repositorio.
- **Dónde van las variables**: para desarrollo local, copia `.env.example` a `.env.local` (ignorado por Git). En entornos de integración continua o despliegue, configúralas en **GitHub Actions Secrets / Variables** o en el gestor de secretos de la plataforma de hosting.
- **Credenciales de demostración**: las cuentas listadas en la sección siguiente (`admin@cima.local`, `lider@cima.local`, `demo1@cima.local`, `demo2@cima.local`) son exclusivamente usuarios ficticios de demostración cuyos hashes bcrypt residen en `src/server-data/usuarios-demo.json` (regenerable con `scripts/generate-demo-users.mjs`).

## Autenticación en servidor y usuarios demo por rol

La sesión se gestiona en el servidor mediante cookie `httpOnly` (`cima_session`, `SameSite=Lax`, `Secure` en producción sobre HTTPS) con un JWT firmado de **8 horas**:

- `POST /api/auth/login`: valida correo y contraseña contra hashes bcrypt, emite la cookie de sesión y limita intentos fallidos a **5 por minuto por IP** en memoria.
- `GET /api/auth/me`: devuelve `{ rol, organizacion }` de la sesión activa o `401`.
- `POST /api/auth/logout`: revoca la cookie de sesión en el navegador; el cliente además purga los datos locales sensibles.
- `GET /api/capas/restringida/[municipio]` y `POST /api/sync/batch`: toman el rol exclusivamente de la cookie verificada en servidor (`401` sin sesión, `403` si el rol no tiene permiso). Las antiguas cabeceras `x-cima-rol` y `x-cima-ambiente` ya no se aceptan.
- **Modo sin conexión**: la sesión cacheada en el cliente permite seguir consultando capas descargadas, notas, respuestas guardadas y `outbox` sin red. Al reconectar, si el servidor responde `401` (sesión vencida), las operaciones pendientes se conservan intactas en el `outbox` y se muestra un aviso para volver a iniciar sesión.

| Rol | Correo | Contraseña | Alcance de datos |
| --- | --- | --- | --- |
| `visitante` (sin sesión) | — | — | Solo datos `abierto` (solo lectura) |
| `lider_productor` | `lider@cima.local` | `cima123` | `abierto` + `comunitario` |
| `administrador` | `admin@cima.local` | `admin123` | `abierto` + `comunitario` + `restringido` (en ambiente autorizado) y panel `/admin` |
| Pendientes (requieren aprobación en `/admin`) | `demo1@cima.local`, `demo2@cima.local` | `cima123` | Se asigna `lider_productor`, `organizacion` o `administrador` al aprobar |

### Limitaciones de la autenticación actual

- **Sin *refresh tokens***: el JWT vence a las 8 horas y requiere volver a iniciar sesión.
- **Sin registro ni gestión de usuarios persistida en servidor**: las cuentas verificadas por `/api/auth/login` provienen del archivo `src/server-data/usuarios-demo.json` (solo usuarios de demostración).
- **Límite de intentos en memoria**: el control de 5 intentos fallidos por minuto por IP reside en la memoria del proceso Node.js y se reinicia al reiniciar el servidor.

## Cómo probar el modo offline

El Service Worker (`public/sw.js`) se registra únicamente en **producción**.

1. Compila e inicia el servidor de producción (recuerda que la demo local en modo producción también exige `AUTH_SECRET` de al menos 32 caracteres; `npm run build` no la necesita):
   ```powershell
   # PowerShell (Windows)
   npm run build
   $env:AUTH_SECRET = "mi-secreto-local-produccion-de-al-menos-32-caracteres"
   npm start
   ```
   ```bash
   # Bash (Linux / macOS)
   npm run build
   export AUTH_SECRET="mi-secreto-local-produccion-de-al-menos-32-caracteres"
   npm start
   ```
2. Abre [http://localhost:3000/mapa](http://localhost:3000/mapa) en Chrome o Edge.
3. En **DevTools → Application → Service Workers**, verifica que `/sw.js` esté activo y que existan los cachés `cima-v2` (app shell y chunks estáticos) y `cima-data-v1` (GeoJSON del municipio activo).
4. En **DevTools → Network**, marca **Offline**: el encabezado cambia a **Sin conexión** conservando la fecha de **Última conexión**.
5. Recarga cada ruta (`/`, `/mapa`, `/notas`, `/glosario`, `/archivos`, `/login`, `/register`, `/admin`) y comprueba que abren sin errores en consola con el mapa y las capas operativas.
6. Guarda una nota en `/mapa` y una respuesta en el Asistente sin conexión, vuelve a activar la red y verifica en `/notas` que el `outbox` sincroniza contra `/api/sync/batch` sin duplicar registros.

## Datos de demostración y fuentes

Todo dato cartográfico sintético o de cobertura mínima se marca visiblemente como **"Datos de demostración"**. Los hechos del corpus del asistente (`src/data/corpus/propuesta-cima.ts`) citan exclusivamente la **Propuesta CIMA**:

- Inventario de **1.291 registros biológicos** (20 peces, 17 anfibios, 19 reptiles, 179 aves, 30 mamíferos, 27 plantas vasculares) en La Dorada y Victoria.
- Sensores y series: **CHIRPS** (1981-2024, 0,05°), **GPM IMERG** (latencia < 3 h), **Sentinel-2** (10 m) y **Planet NICFI** (4,77 m).
- Contexto territorial: **La Dorada** (temperaturas > 35 °C y 54 % de suelos sobreutilizados, IGAC 2017), **Norcasia** (minería ilegal), **Victoria** (expansión de aguacate Hass) y **Samaná** (cercanía al PNN Selva de Florencia).
- Límites municipales y capas de ejemplo en `src/data/capas/*.geojson`: polígonos aproximados marcados con `demo: true` pendientes de reemplazo por cartografía oficial DANE/IGAC.

## Despliegue con Docker

La aplicación incluye un `Dockerfile` multi-etapa (Next.js `output: "standalone"`, usuario no root y `HEALTHCHECK` sin `curl`) y un `docker-compose.yml` listo para levantar en el puerto `3000`.

`docker compose` **fallará explícitamente** si `AUTH_SECRET` no está definida en tu entorno (nunca escribas el secreto en `docker-compose.yml` ni lo subas al repositorio):

```powershell
# PowerShell (Windows)
$env:AUTH_SECRET = "mi-secreto-produccion-de-al-menos-32-caracteres"
docker compose up --build
```

```bash
# Bash (Linux / macOS)
export AUTH_SECRET="mi-secreto-produccion-de-al-menos-32-caracteres"
docker compose up --build

# Opcional: pasar el hash de commit al build
NEXT_PUBLIC_COMMIT_SHA=$(git rev-parse --short HEAD) docker compose up --build

# Detener el contenedor
docker compose down
```

- **URL de salud (*healthcheck*)**: `http://localhost:3000/api/health` (responde HTTP `200` con `{ "status": "ok", "version", "commit", "timestamp" }` y `Cache-Control: no-store`).
- **Verificación de capa restringida dentro del contenedor**:
  - Sin sesión (o con las antiguas cabeceras `x-cima-rol`/`x-cima-ambiente`): `curl -i http://localhost:3000/api/capas/restringida/samana` → `401`.
  - Con sesión real de administrador: inicia sesión con `curl -c cookies.txt -X POST -H "Content-Type: application/json" -d '{"email":"admin@cima.local","password":"<contraseña-demo>"}' http://localhost:3000/api/auth/login` y luego `curl -i -b cookies.txt http://localhost:3000/api/capas/restringida/samana` → `200`.

### Limitaciones del despliegue actual en Docker

- **Estado de sincronización en memoria**: el almacén de `/api/sync/batch` vive en la memoria del proceso Node.js del servidor y **se pierde al reiniciar el contenedor**.
- **Autenticación mínima con usuarios demo**: las sesiones se verifican en servidor con JWT (`AUTH_SECRET`), pero las cuentas activas son de demostración (`usuarios-demo.json`), sin *refresh tokens* ni registro persistido en base de datos, y el *rate limit* vive en memoria.
- **Datos de demostración**: las capas GeoJSON, alertas y registros cartográficos incluidos son de demostración pendientes de cartografía oficial DANE/IGAC.

## Pruebas

```bash
# Pruebas unitarias (Vitest: ragService, traductor, outbox, permisos)
npm test

# Linter y compilación de producción
npm run lint
npm run build

# Pruebas E2E y accesibilidad WCAG 2.2 AA (Playwright + Axe)
# Requiere navegadores instalados: npx playwright install chromium
npm run build && npm run test:e2e
```

## Limitaciones

- El almacén de `/api/sync/batch` y el *rate limit* de login viven en memoria del servidor (sin base de datos backend persistente), y la autenticación utiliza cuentas de demostración sin *refresh tokens* ni registro en servidor.
- Los límites municipales y capas GeoJSON de demostración son aproximados y requieren sustitución por capas oficiales DANE/IGAC e IDEAM.
- La búsqueda del asistente es léxica (BM25 simplificado) sobre un corpus local acotado y no utiliza un modelo generativo externo.

## Trabajo futuro

- **Administración de fuentes**: versionado, carga y validación curada de capas oficiales desde `/admin`.
- **Voz en campo**: robustecimiento del dictado y lectura en voz alta en dispositivos móviles de baja conectividad.
- **Datos reales**: integración de límites oficiales DANE/IGAC, series climáticas reales (CHIRPS/IMERG) y backend persistente con autenticación real.
- **Pilotaje en campo**: pruebas de usabilidad, accesibilidad y protocolos de soberanía de datos con organizaciones comunitarias de Samaná, Norcasia, Victoria y La Dorada.

## Licencia

Por definir (MIT o GPL, titularidad Universidad de Caldas).

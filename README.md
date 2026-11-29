# Plataforma CIMA

**Conexión Inteligente por el Magdalena Caldense** — Aplicación web progresiva (PWA) *offline-first*, *mobile-first* y accesible (WCAG 2.2 AA) construida con Next.js 15 (App Router), TypeScript estricto, Tailwind CSS 4, MapLibre GL JS, Dexie (IndexedDB) y Zustand.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

### Regenerar iconos PWA

Los iconos PNG (`192x192`, `512x512` y variantes `maskable`) ubicados en `public/icons/` se generan sin dependencias externas mediante:

```bash
node scripts/generate-pwa-icons.mjs
```

## Cómo probar el modo offline

El Service Worker (`public/sw.js`) se registra únicamente en **producción** para evitar interferencias con el recargado en caliente de desarrollo.

1. Compila e inicia el servidor de producción:
   ```bash
   npm run build
   npm start
   ```
2. Abre [http://localhost:3000/mapa](http://localhost:3000/mapa) en Chrome o Edge.
3. Abre **DevTools → Application → Service Workers** y verifica que `/sw.js` esté activo (`activated and is running`) y que exista el caché `cima-v1` en **Cache Storage** con el *app shell*, las rutas principales y los assets de `/_next/static/*`.
4. Verifica en el encabezado el indicador **En línea** junto a la fecha de **Última sinc.**.
5. Abre **DevTools → Network**, marca la casilla **Offline** y confirma que el encabezado cambia inmediatamente a **Sin conexión** conservando la última fecha de sincronización.
6. Recarga (`F5` / `Ctrl+R`) cada una de las rutas y comprueba que abren sin errores en consola y con el mapa local + capas GeoJSON operativas:
   - `/`
   - `/mapa`
   - `/archivos`
   - `/glosario`
   - `/notas`
   - `/login`
   - `/register`
   - `/admin`
7. Para probar la página de respaldo offline (`/offline.html`), navega sin conexión a una ruta que no haya sido visitada ni precacheada (por ejemplo, `/ruta-no-cacheada`).
8. Para validar instalabilidad, ejecuta **DevTools → Lighthouse** (en modo normal, con red activa) y verifica el manifiesto (`/manifest.webmanifest`), los iconos PNG 192/512 (incluyendo `maskable`) y el Service Worker activo.

## Verificación

```bash
npm run lint
npm run build
```

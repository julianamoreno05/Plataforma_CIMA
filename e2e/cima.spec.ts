import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Flujo E2E Plataforma CIMA", () => {
  test("elegir municipio -> preguntar -> ver mapa -> guardar offline -> reconectar -> sincronizar sin duplicados", async ({
    page,
    context,
  }) => {
    await page.goto("/");

    // 1. Elegir municipio (La Dorada)
    await page.locator("#home-municipio-select").selectOption("la-dorada");
    await expect(page.getByText("Datos de demostración: cobertura mínima")).toBeVisible();

    // 2. Ir al mapa
    await page.getByRole("link", { name: /Abrir el mapa/i }).click();
    await page.waitForURL("**/mapa");
    await expect(page.getByText("Datos de demostración: cobertura mínima").locator("visible=true").first()).toBeVisible();

    // 3. Abrir asistente y preguntar
    await page.getByRole("button", { name: "Asistente" }).click();
    await page.locator("#chat-c1-draft").fill("¿Qué datos hay de temperatura y suelos en La Dorada?");
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByText(/35 °C/)).toBeVisible({ timeout: 10_000 });

    // 4. Desconectar red y guardar respuesta para después
    await context.setOffline(true);
    await expect(page.getByText("Sin conexión").first()).toBeVisible();
    await page.getByRole("button", { name: "Guardar para después" }).last().click();
    await expect(page.getByText("Guardada para después ✓")).toBeVisible();

    // 5. Reconectar y sincronizar en /notas sin duplicados (soporta auto-sync al reconectar o clic manual)
    await context.setOffline(false);
    await page.goto("/notas");
    const syncBtn = page.getByRole("button", { name: /Sincronizar outbox/i });
    // Esperar a que el registro cargue desde IndexedDB: antes de eso el botón aparece deshabilitado en (0).
    await expect(page.getByText("Respuestas guardadas (1)")).toBeVisible({ timeout: 15_000 });
    if (await syncBtn.isEnabled()) {
      await syncBtn.click();
    }
    await expect(page.getByRole("button", { name: /Sincronizar outbox \(0\)/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Respuestas guardadas (1)")).toBeVisible();
    await expect(page.getByText("Vigente").locator("visible=true").first()).toBeVisible({ timeout: 10_000 });
  });

  test("conflicto 409 y resolución explícita sin sobrescribir en silencio", async ({ page }) => {
    await page.goto("/mapa");
    await page.getByRole("button", { name: "+ Anotar" }).click();
    await page.locator("#nota-titulo").fill("Nota prueba conflicto");
    await page.locator("#nota-contenido").fill("Observación inicial en campo.");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Guardar nota/i }).click();
    await expect(page.locator("#nota-titulo")).toBeHidden();

    await page.goto("/notas");
    await expect(page.getByText("Nota prueba conflicto")).toBeVisible();
    await page.getByRole("button", { name: "Simular conflicto (409)" }).first().click();

    await expect(page.getByText(/Conflicto de versión \(409\)/i)).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Conservar ambas" }).click();
    await expect(page.getByRole("heading", { name: /\(copia local\)/i })).toBeVisible({ timeout: 10_000 });
  });

  test("capa restringida oculta para lider_productor y visible para administrador", async ({
    page,
  }) => {
    // Iniciar sesión como líder productor
    await page.goto("/login");
    await page.locator("#email").fill("lider@cima.local");
    await page.locator("#password").fill("cima123");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL("**/");

    await page.goto("/mapa");
    await expect(page.getByText("Patrimonio Biocultural")).toHaveCount(0);

    // Cerrar sesión e ingresar como administrador
    await page.getByRole("button", { name: "Salir" }).click();
    await page.waitForURL("**/login");
    await page.locator("#email").fill("admin@cima.local");
    await page.locator("#password").fill("admin123");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/mapa");
    const abrirCapas = page.getByRole("button", { name: /^Capas \(/ });
    if (await abrirCapas.isVisible()) {
      await abrirCapas.click();
    }
    await expect(page.getByText("Patrimonio Biocultural").locator("visible=true").first()).toBeVisible();
  });

  test("auditoría de accesibilidad Axe (sin violaciones críticas) en pantallas principales", async ({
    page,
  }) => {
    for (const route of ["/", "/glosario", "/notas", "/acerca", "/login"]) {
      await page.goto(route);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const critical = results.violations.filter((v) => v.impact === "critical");
      expect(critical, `Violaciones críticas en ${route}`).toEqual([]);
    }
  });

  test("Anexo C: muestra versión, fuentes y cambia a Sin conexión al apagar la red", async ({
    page,
    context,
  }) => {
    await page.goto("/mapa");
    const footer = page.getByTestId("estado-sistema");
    await expect(footer).toBeVisible();
    await expect(footer.getByText(/v0\.1\.0/).locator("visible=true").first()).toBeVisible();
    await expect(footer.getByText("En línea").locator("visible=true").first()).toBeVisible();

    await context.setOffline(true);
    await expect(footer.getByText("Sin conexión").locator("visible=true").first()).toBeVisible();
    await context.setOffline(false);

    // En /acerca un visitante ve fuentes abiertas pero nunca el sitio restringido
    await page.goto("/acerca");
    await expect(
      page.getByRole("heading", { name: /Acerca de Plataforma CIMA/i }),
    ).toBeVisible();
    await expect(page.getByText("Sitio sensible de prueba")).toHaveCount(0);
    await expect(page.getByText("Patrimonio Biocultural")).toHaveCount(0);
  });
});

test("capa restringida no es descargable sin autorización", async ({ request }) => {
  expect((await request.get("/capas/restringido-samana.geojson")).status()).toBe(404);
  expect((await request.get("/api/capas/restringida/samana")).status()).toBe(403);
  const ok = await request.get("/api/capas/restringida/samana", {
    headers: { "x-cima-rol": "administrador", "x-cima-ambiente": "autorizado" },
  });
  expect(ok.status()).toBe(200);
});

test("endpoint de salud /api/health responde 200", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.status).toBe("ok");
  expect(body.version).toBeTruthy();
});

test("CU5 observabilidad: visitante no accede a /admin; administrador ve consulta válida y sin evidencia", async ({
  page,
}) => {
  // 1. Visitante no puede ver el panel de observabilidad
  await page.goto("/admin");
  await expect(page.getByText(/Inicia sesión con una cuenta de administrador/i)).toBeVisible();
  await expect(page.getByTestId("metric-total")).toHaveCount(0);

  // 2. Ingresar como administrador
  await page.goto("/login");
  await page.locator("#email").fill("admin@cima.local");
  await page.locator("#password").fill("admin123");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/admin");

  // 3. Realizar una consulta válida y una sin evidencia en /mapa
  await page.goto("/mapa");
  await page.getByRole("button", { name: "Asistente" }).click();
  await page.locator("#chat-c1-draft").fill("¿Qué dice la propuesta sobre el PNN Selva de Florencia?");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(/Selva de Florencia/i).first()).toBeVisible({ timeout: 10_000 });

  await page.locator("#chat-c1-draft").fill("¿Cuál es el precio del bitcoin en Tokio hoy?");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("Abstención").first()).toBeVisible({ timeout: 10_000 });

  // 4. Verificar métricas y tablas en /admin
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Versión de fuentes" })).toBeVisible();
  await expect(page.getByTestId("metric-total")).toHaveText("2", { timeout: 10_000 });
  await expect(page.getByTestId("metric-abstencion")).toHaveText("50%");
  await expect(page.getByTestId("metric-p50")).toBeVisible();
  await expect(page.getByTestId("metric-p95")).toBeVisible();
  await expect(page.getByText(/precio del bitcoin en Tokio/i).first()).toBeVisible();
});

test("migración Dexie v2 a v3 preserva notas y outbox existentes sin pérdida", async ({ page }) => {
  await page.goto("/");

  // Crear base de datos cima-notes en versión 2 con una nota y un outbox
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const del = indexedDB.deleteDatabase("cima-notes");
      del.onsuccess = () => resolve();
      del.onerror = () => reject(del.error);
    });

    await new Promise<void>((resolve, reject) => {
      // Dexie multiplica las versiones de esquema por 10 (v2 en Dexie = versión nativa 20 en IndexedDB)
      const req = indexedDB.open("cima-notes", 20);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore("notes", { keyPath: "id", autoIncrement: true });
        const notas = db.createObjectStore("notas", { keyPath: "id" });
        notas.createIndex("updatedAt", "updatedAt");
        const resp = db.createObjectStore("respuestas", { keyPath: "id" });
        resp.createIndex("createdAt", "createdAt");
        const outbox = db.createObjectStore("outbox", { keyPath: "opId" });
        outbox.createIndex("createdAt", "createdAt");
        outbox.createIndex("estado", "estado");
        const aud = db.createObjectStore("auditoria", { keyPath: "id", autoIncrement: true });
        aud.createIndex("createdAt", "createdAt");
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(["notas", "outbox"], "readwrite");
        const now = "2026-11-28T12:00:00.000Z";
        const nota = {
          id: "nota-v2-mig",
          municipio: "samana",
          titulo: "Nota previa v2 preservada",
          contenido: "Contenido existente antes de subir a v3.",
          categoria: "ambiental",
          visibilidad: "publica",
          claseDato: "abierto",
          consentimiento: true,
          autor: "Tester v2",
          usuarioId: "usr-v2",
          version: 0,
          estado: "pendiente",
          historial: [],
          createdAt: now,
          updatedAt: now,
        };
        tx.objectStore("notas").put(nota);
        tx.objectStore("outbox").put({
          opId: "op-v2-mig",
          tipo: "nota",
          entityId: "nota-v2-mig",
          baseVersion: 0,
          payload: nota,
          deviceId: "dev-v2",
          usuarioId: "usr-v2",
          createdAt: now,
          intentos: 0,
          estado: "pendiente",
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  });

  // Abrir /notas dispara Dexie v3; la nota y el outbox de v2 deben seguir intactos
  await page.goto("/notas");
  await expect(page.getByText("Nota previa v2 preservada")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: /Sincronizar outbox \(1\)/i })).toBeVisible();
});

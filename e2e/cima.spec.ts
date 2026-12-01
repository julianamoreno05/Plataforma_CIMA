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

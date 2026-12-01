import { readFileSync } from "node:fs";
import path from "node:path";
import { SignJWT } from "jose";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as restrictedLayerGet } from "@/app/api/capas/restringida/[municipio]/route";
import {
  AUTH_COOKIE_NAME,
  getAuthSecretKey,
  resetAllLoginRateLimits,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth-server";

function getReadmeDemoPassword(email: string): string {
  const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
  for (const line of readme.split(/\r?\n/)) {
    if (line.includes(email)) {
      const cells = line.split("|").map((c) => c.trim().replace(/`/g, ""));
      if (cells.length >= 4 && cells[3]) {
        return cells[3];
      }
    }
  }
  throw new Error(`No se encontró contraseña demo en README.md para ${email}`);
}

function extractCookiePair(setCookie: string | null): string {
  if (!setCookie) return "";
  return setCookie.split(";")[0] ?? "";
}

describe("JWT y verificación de sesión (auth-server)", () => {
  it("firma y verifica correctamente un token válido", async () => {
    const token = await signSessionToken({
      sub: "usr-admin",
      rol: "administrador",
      organizacion: "Mesa Técnica CIMA",
      nombre: "Administrador CIMA",
      email: "admin@cima.local",
    });

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe("usr-admin");
    expect(verified?.rol).toBe("administrador");
    expect(verified?.organizacion).toBe("Mesa Técnica CIMA");
  });

  it("rechaza un token vencido", async () => {
    const expired = await signSessionToken(
      {
        sub: "usr-lider",
        rol: "lider_productor",
        organizacion: "Asociación Samaná",
      },
      "-1s",
    );

    const verified = await verifySessionToken(expired);
    expect(verified).toBeNull();
  });

  it("rechaza un token manipulado", async () => {
    const token = await signSessionToken({
      sub: "usr-lider",
      rol: "lider_productor",
      organizacion: "Asociación Samaná",
    });

    const parts = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: "usr-lider", rol: "administrador", organizacion: "Fake" }),
    ).toString("base64url");
    const tampered = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("rechaza un rol inválido al firmar y al verificar", async () => {
    await expect(
      signSessionToken({
        sub: "usr-x",
        rol: "superadmin" as never,
        organizacion: "X",
      }),
    ).rejects.toThrow();

    const forgedRoleToken = await new SignJWT({
      rol: "visitante",
      organizacion: "Ninguna",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("usr-x")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(getAuthSecretKey());

    expect(await verifySessionToken(forgedRoleToken)).toBeNull();
  });
});

describe("API de autenticación (/api/auth/*) y capa restringida", () => {
  beforeEach(() => {
    resetAllLoginRateLimits();
  });

  it("permite login correcto, consulta /api/auth/me y cierra sesión con /api/auth/logout", async () => {
    const adminPassword =
      process.env.DEMO_ADMIN_PASSWORD || getReadmeDemoPassword("admin@cima.local");

    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({ email: "admin@cima.local", password: adminPassword }),
      }),
    );

    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    const cookiePair = extractCookiePair(setCookie);
    const meRes = await meGet(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: cookiePair },
      }),
    );
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.rol).toBe("administrador");
    expect(meBody.organizacion).toBeTruthy();

    const logoutRes = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", { method: "POST" }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("devuelve error genérico 401 en login incorrecto y aplica límite de 5 intentos por minuto", async () => {
    const wrongPassRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({ email: "admin@cima.local", password: "incorrecta-xyz" }),
      }),
    );
    const unknownUserRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: JSON.stringify({ email: "noexiste@cima.local", password: "incorrecta-xyz" }),
      }),
    );

    expect(wrongPassRes.status).toBe(401);
    expect(unknownUserRes.status).toBe(401);
    const body1 = await wrongPassRes.json();
    const body2 = await unknownUserRes.json();
    expect(body1.error).toBe(body2.error);

    // 4 intentos fallidos adicionales desde 10.0.0.2 (total 5)
    for (let i = 0; i < 4; i += 1) {
      const r = await loginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
          body: JSON.stringify({ email: "admin@cima.local", password: "mal" }),
        }),
      );
      expect(r.status).toBe(401);
    }

    // 6to intento bloqueado con 429
    const limitedRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({ email: "admin@cima.local", password: "mal" }),
      }),
    );
    expect(limitedRes.status).toBe(429);
  });

  it("protege /api/capas/restringida/samana: 401 sin sesión, 401 con cabeceras falsificadas, 403 con líder, 200 con administrador", async () => {
    // Sin sesión -> 401
    const unauthRes = await restrictedLayerGet(
      new Request("http://localhost:3000/api/capas/restringida/samana"),
      { params: Promise.resolve({ municipio: "samana" }) },
    );
    expect(unauthRes.status).toBe(401);

    // Viejo ataque con cabeceras x-cima-rol / x-cima-ambiente -> 401 (no 200)
    const spoofedRes = await restrictedLayerGet(
      new Request("http://localhost:3000/api/capas/restringida/samana", {
        headers: {
          "x-cima-rol": "administrador",
          "x-cima-ambiente": "autorizado",
        },
      }),
      { params: Promise.resolve({ municipio: "samana" }) },
    );
    expect(spoofedRes.status).toBe(401);

    // Sesión líder -> 403
    const liderToken = await signSessionToken({
      sub: "usr-lider",
      rol: "lider_productor",
      organizacion: "Asociación Productores Samaná",
    });
    const liderRes = await restrictedLayerGet(
      new Request("http://localhost:3000/api/capas/restringida/samana", {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${liderToken}` },
      }),
      { params: Promise.resolve({ municipio: "samana" }) },
    );
    expect(liderRes.status).toBe(403);

    // Sesión administrador -> 200
    const adminToken = await signSessionToken({
      sub: "usr-admin",
      rol: "administrador",
      organizacion: "Mesa Técnica CIMA",
    });
    const adminRes = await restrictedLayerGet(
      new Request("http://localhost:3000/api/capas/restringida/samana", {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
      }),
      { params: Promise.resolve({ municipio: "samana" }) },
    );
    expect(adminRes.status).toBe(200);
    const geojson = await adminRes.json();
    expect(geojson.type).toBe("FeatureCollection");

    // Municipio inexistente con administrador -> 404
    const notFoundRes = await restrictedLayerGet(
      new Request("http://localhost:3000/api/capas/restringida/norcasia", {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
      }),
      { params: Promise.resolve({ municipio: "norcasia" }) },
    );
    expect(notFoundRes.status).toBe(404);
  });
});

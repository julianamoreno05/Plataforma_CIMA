import { beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/sync/batch/route";
import { AUTH_COOKIE_NAME, signSessionToken } from "@/lib/auth-server";

let liderCookie = "";

beforeAll(async () => {
  const token = await signSessionToken({
    sub: "usr-lider",
    rol: "lider_productor",
    organizacion: "Asociación Productores Samaná",
    nombre: "Líder Productor",
    email: "lider@cima.local",
  });
  liderCookie = `${AUTH_COOKIE_NAME}=${token}`;
});

function makeBatchRequest(operations: unknown[], withAuth = true) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (withAuth) {
    headers.cookie = liderCookie;
  }
  return new Request("http://localhost:3000/api/sync/batch", {
    method: "POST",
    headers,
    body: JSON.stringify({ operations }),
  });
}

describe("outbox y /api/sync/batch (idempotencia y conflictos 409)", () => {
  it("rechaza con 401 si no hay sesión válida", async () => {
    const res = await POST(makeBatchRequest([], false));
    expect(res.status).toBe(401);
  });
  it("es idempotente por opId: enviar el mismo opId dos veces crea un solo registro", async () => {
    const opId = crypto.randomUUID();
    const entityId = crypto.randomUUID();
    const op = {
      opId,
      tipo: "nota",
      entityId,
      baseVersion: 0,
      deviceId: "device-test-1",
      usuarioId: "usr-test",
      createdAt: new Date().toISOString(),
      payload: {
        id: entityId,
        titulo: "Observación en campo",
        contenido: "Registro de prueba offline.",
        autor: "Tester",
        updatedAt: new Date().toISOString(),
      },
    };

    const res1 = await POST(makeBatchRequest([op]));
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.results[0].status).toBe("sincronizado");
    expect(data1.results[0].version).toBe(1);
    expect(data1.results[0].deduplicated).toBeUndefined();

    // Reenvío exacto del mismo opId
    const res2 = await POST(makeBatchRequest([op]));
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.results[0].status).toBe("sincronizado");
    expect(data2.results[0].version).toBe(1);
    expect(data2.results[0].deduplicated).toBe(true);
  });

  it("responde 409 cuando dos ediciones parten de la misma versión sin sobrescribir", async () => {
    const entityId = crypto.randomUUID();
    const now = new Date().toISOString();

    // v1 inicial
    const createRes = await POST(
      makeBatchRequest([
        {
          opId: crypto.randomUUID(),
          tipo: "nota",
          entityId,
          baseVersion: 0,
          deviceId: "dev-a",
          usuarioId: "usr-a",
          createdAt: now,
          payload: {
            id: entityId,
            titulo: "Nota base",
            contenido: "Contenido v1",
            autor: "A",
            updatedAt: now,
          },
        },
      ]),
    );
    expect(createRes.status).toBe(200);

    // Dispositivo A actualiza v1 -> v2
    const editA = await POST(
      makeBatchRequest([
        {
          opId: crypto.randomUUID(),
          tipo: "nota",
          entityId,
          baseVersion: 1,
          deviceId: "dev-a",
          usuarioId: "usr-a",
          createdAt: now,
          payload: {
            id: entityId,
            titulo: "Nota editada por A",
            contenido: "Contenido v2",
            autor: "A",
            updatedAt: now,
          },
        },
      ]),
    );
    expect(editA.status).toBe(200);

    // Dispositivo B intenta actualizar partiendo también de v1 -> conflicto 409
    const editB = await POST(
      makeBatchRequest([
        {
          opId: crypto.randomUUID(),
          tipo: "nota",
          entityId,
          baseVersion: 1,
          deviceId: "dev-b",
          usuarioId: "usr-b",
          createdAt: now,
          payload: {
            id: entityId,
            titulo: "Nota editada por B",
            contenido: "Contenido B",
            autor: "B",
            updatedAt: now,
          },
        },
      ]),
    );
    expect(editB.status).toBe(409);
    const conflictBody = await editB.json();
    expect(conflictBody.hasConflicts).toBe(true);
    expect(conflictBody.results[0].status).toBe("conflicto");
    expect(conflictBody.results[0].serverVersion).toBe(2);
    expect(conflictBody.results[0].serverPayload.titulo).toBe("Nota editada por A");
  });
});

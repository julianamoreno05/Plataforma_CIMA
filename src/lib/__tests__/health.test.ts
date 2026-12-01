import { describe, expect, it } from "vitest";
import { GET, dynamic } from "@/app/api/health/route";
import { APP_VERSION } from "@/lib/app-info";

describe("GET /api/health", () => {
  it("responde 200 con status ok, versión, commit y timestamp ISO, sin caché", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");

    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.version).toBe(APP_VERSION);
    expect(typeof body.commit).toBe("string");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    expect(Object.keys(body).sort()).toEqual(["commit", "status", "timestamp", "version"]);
  });

  it("está marcada como dinámica", () => {
    expect(dynamic).toBe("force-dynamic");
  });
});

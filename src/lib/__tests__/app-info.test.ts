import { describe, expect, it } from "vitest";
import packageJson from "../../../package.json";
import { MUNICIPIOS } from "@/data/municipios";
import {
  APP_VERSION,
  CAPAS_FECHA,
  CAPAS_VERSION,
  COMMIT,
  CORPUS_VERSION,
  getCapaFecha,
  getCapaVersion,
} from "@/lib/app-info";

describe("app-info (Anexo C: versión, commit, corpus y capas)", () => {
  it("expone APP_VERSION desde package.json y un COMMIT válido", () => {
    expect(APP_VERSION).toBe(packageJson.version);
    expect(APP_VERSION.length).toBeGreaterThan(0);
    expect(typeof COMMIT).toBe("string");
    expect(COMMIT.trim().length).toBeGreaterThan(0);
  });

  it("expone CORPUS_VERSION y una versión y fecha de capa por cada municipio", () => {
    expect(CORPUS_VERSION).toMatch(/^corpus-\d{4}-\d{2}-\d{2}/);

    for (const municipio of MUNICIPIOS) {
      expect(CAPAS_VERSION[municipio.id]).toBeTruthy();
      expect(CAPAS_FECHA[municipio.id]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(getCapaVersion(municipio.id)).toBe(CAPAS_VERSION[municipio.id]);
      expect(getCapaFecha(municipio.id)).toBe(CAPAS_FECHA[municipio.id]);
    }
  });
});

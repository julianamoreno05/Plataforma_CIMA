import { describe, expect, it } from "vitest";
import { puede, resolverClaseDerivada } from "@/lib/permisos";

describe("matriz de permisos (puede)", () => {
  it("visitante solo consulta datos abiertos y nunca comunitarios ni restringidos", () => {
    expect(puede("visitante", "ver", "abierto")).toBe(true);
    expect(puede(null, "consultar", "abierto")).toBe(true);
    expect(puede("visitante", "ver", "comunitario")).toBe(false);
    expect(puede("visitante", "ver", "restringido", { ambienteAutorizado: true })).toBe(false);
    expect(puede("visitante", "editar", "abierto")).toBe(false);
  });

  it("lider_productor y organizacion ven abierto y comunitario, pero NUNCA restringido", () => {
    for (const rol of ["lider_productor", "organizacion"] as const) {
      expect(puede(rol, "ver", "abierto")).toBe(true);
      expect(puede(rol, "ver", "comunitario")).toBe(true);
      expect(puede(rol, "descargar", "comunitario")).toBe(true);
      expect(puede(rol, "ver", "restringido", { ambienteAutorizado: true })).toBe(false);
      expect(puede(rol, "descargar", "restringido", { ambienteAutorizado: true })).toBe(false);
      expect(puede(rol, "cachear", "restringido", { ambienteAutorizado: true })).toBe(false);
      expect(puede(rol, "administrar", "abierto")).toBe(false);
    }
  });

  it("administrador solo accede a restringido en ambiente autorizado", () => {
    expect(puede("administrador", "ver", "restringido", { ambienteAutorizado: false })).toBe(false);
    expect(puede("administrador", "ver", "restringido")).toBe(false);
    expect(puede("administrador", "ver", "restringido", { ambienteAutorizado: true })).toBe(true);
    expect(puede("administrador", "descargar", "restringido", { ambienteAutorizado: true })).toBe(
      true,
    );
    expect(puede("administrador", "administrar", "abierto")).toBe(true);
  });

  it("derivado hereda siempre la clase más alta de sus fuentes", () => {
    expect(resolverClaseDerivada(["abierto", "comunitario"])).toBe("comunitario");
    expect(resolverClaseDerivada(["abierto", "comunitario", "restringido"])).toBe("restringido");
    expect(resolverClaseDerivada([])).toBe("restringido");

    expect(
      puede("visitante", "ver", "derivado", { clasesOrigen: ["abierto", "comunitario"] }),
    ).toBe(false);
    expect(
      puede("lider_productor", "ver", "derivado", { clasesOrigen: ["abierto", "comunitario"] }),
    ).toBe(true);
    expect(
      puede("lider_productor", "ver", "derivado", {
        clasesOrigen: ["abierto", "restringido"],
        ambienteAutorizado: true,
      }),
    ).toBe(false);
    expect(
      puede("administrador", "ver", "derivado", {
        clasesOrigen: ["abierto", "restringido"],
        ambienteAutorizado: true,
      }),
    ).toBe(true);
  });
});

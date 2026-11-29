import test from "node:test";
import assert from "node:assert/strict";
import { puede, resolverClaseDerivada } from "../permisos.ts";

test("visitante solo consulta datos abiertos y nunca comunitarios ni restringidos", () => {
  assert.equal(puede("visitante", "ver", "abierto"), true);
  assert.equal(puede(null, "consultar", "abierto"), true);
  assert.equal(puede("visitante", "ver", "comunitario"), false);
  assert.equal(puede("visitante", "ver", "restringido", { ambienteAutorizado: true }), false);
  assert.equal(puede("visitante", "editar", "abierto"), false);
});

test("lider_productor y organizacion ven abierto y comunitario, pero NUNCA restringido", () => {
  for (const rol of ["lider_productor", "organizacion"] as const) {
    assert.equal(puede(rol, "ver", "abierto"), true);
    assert.equal(puede(rol, "ver", "comunitario"), true);
    assert.equal(puede(rol, "descargar", "comunitario"), true);
    assert.equal(puede(rol, "ver", "restringido", { ambienteAutorizado: true }), false);
    assert.equal(puede(rol, "descargar", "restringido", { ambienteAutorizado: true }), false);
    assert.equal(puede(rol, "cachear", "restringido", { ambienteAutorizado: true }), false);
    assert.equal(puede(rol, "administrar", "abierto"), false);
  }
});

test("administrador solo ve restringido en ambiente autorizado", () => {
  assert.equal(puede("administrador", "ver", "restringido", { ambienteAutorizado: false }), false);
  assert.equal(puede("administrador", "ver", "restringido"), false);
  assert.equal(puede("administrador", "ver", "restringido", { ambienteAutorizado: true }), true);
  assert.equal(
    puede("administrador", "descargar", "restringido", { ambienteAutorizado: true }),
    true,
  );
  assert.equal(puede("administrador", "administrar", "abierto"), true);
});

test("derivado hereda siempre la clase más alta de sus fuentes", () => {
  assert.equal(resolverClaseDerivada(["abierto", "comunitario"]), "comunitario");
  assert.equal(resolverClaseDerivada(["abierto", "comunitario", "restringido"]), "restringido");
  assert.equal(resolverClaseDerivada([]), "restringido");

  assert.equal(
    puede("visitante", "ver", "derivado", { clasesOrigen: ["abierto", "comunitario"] }),
    false,
  );
  assert.equal(
    puede("lider_productor", "ver", "derivado", { clasesOrigen: ["abierto", "comunitario"] }),
    true,
  );
  assert.equal(
    puede("lider_productor", "ver", "derivado", {
      clasesOrigen: ["abierto", "restringido"],
      ambienteAutorizado: true,
    }),
    false,
  );
  assert.equal(
    puede("administrador", "ver", "derivado", {
      clasesOrigen: ["abierto", "restringido"],
      ambienteAutorizado: true,
    }),
    true,
  );
});

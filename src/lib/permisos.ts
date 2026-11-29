import type { RolUsuario } from "@/types/auth";

export type AccionPermiso =
  | "ver"
  | "consultar"
  | "descargar"
  | "cachear"
  | "editar"
  | "administrar";

export type ClaseDatoBase = "abierto" | "comunitario" | "restringido";
export type ClaseDatoPermiso = ClaseDatoBase | "derivado";

export interface PermisoOpciones {
  /** Requerido para acceder a datos de clase "restringido" como administrador */
  ambienteAutorizado?: boolean;
  /** Clases de las fuentes originales cuando claseDeDato es "derivado" */
  clasesOrigen?: readonly ClaseDatoPermiso[];
}

const PESO_CLASE: Record<ClaseDatoBase, number> = {
  abierto: 1,
  comunitario: 2,
  restringido: 3,
};

/**
 * Un dato derivado hereda siempre la restricción más alta de sus fuentes.
 * Si no se especifican fuentes, falla de forma segura devolviendo "restringido".
 */
export function resolverClaseDerivada(
  clasesOrigen?: readonly ClaseDatoPermiso[],
): ClaseDatoBase {
  if (!clasesOrigen || clasesOrigen.length === 0) {
    return "restringido";
  }

  let maxClase: ClaseDatoBase = "abierto";
  for (const item of clasesOrigen) {
    const base: ClaseDatoBase = item === "derivado" ? "restringido" : item;
    if (PESO_CLASE[base] > PESO_CLASE[maxClase]) {
      maxClase = base;
    }
  }
  return maxClase;
}

/**
 * Evalúa si un rol puede ejecutar una acción sobre una clase de dato.
 *
 * Reglas:
 * - abierto: lo ve/consulta/descarga/cachea cualquiera (incluido visitante).
 * - comunitario: lo ven lider_productor, organizacion y administrador. El visitante NO.
 * - restringido: solo administrador en "ambiente autorizado".
 * - derivado: hereda la clase más alta de sus fuentes.
 * - visitante: solo consulta datos abiertos (no edita ni administra).
 */
export function puede(
  rol: RolUsuario | null | undefined,
  accion: AccionPermiso,
  claseDeDato: ClaseDatoPermiso,
  opciones?: PermisoOpciones,
): boolean {
  const effectiveRole: RolUsuario = rol ?? "visitante";

  if (accion === "administrar") {
    return effectiveRole === "administrador";
  }

  const effectiveClass: ClaseDatoBase =
    claseDeDato === "derivado"
      ? resolverClaseDerivada(opciones?.clasesOrigen)
      : claseDeDato;

  // El visitante solo puede ver/consultar/descargar/cachear datos abiertos
  if (effectiveRole === "visitante") {
    if (accion === "editar") {
      return false;
    }
    return effectiveClass === "abierto";
  }

  if (effectiveClass === "abierto") {
    return true;
  }

  if (effectiveClass === "comunitario") {
    return (
      effectiveRole === "lider_productor" ||
      effectiveRole === "organizacion" ||
      effectiveRole === "administrador"
    );
  }

  // effectiveClass === "restringido"
  return effectiveRole === "administrador" && Boolean(opciones?.ambienteAutorizado);
}

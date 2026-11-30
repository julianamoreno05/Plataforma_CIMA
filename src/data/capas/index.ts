import type { FeatureCollection } from "geojson";
import samanaRaw from "@/data/capas/samana.geojson";
import norcasiaRaw from "@/data/capas/norcasia.geojson";
import victoriaRaw from "@/data/capas/victoria.geojson";
import laDoradaRaw from "@/data/capas/la-dorada.geojson";
import { puede, type ClaseDatoBase } from "@/lib/permisos";
import type { RolUsuario } from "@/types/auth";
import type { LayerId, MunicipioId, PeriodoId } from "@/types/map";

// TODO: reemplazar los límites municipales aproximados y las capas de demostración
// de src/data/capas/*.geojson y public/capas/*.geojson por cartografía oficial DANE/IGAC.

export const CAPAS_POR_MUNICIPIO: Record<MunicipioId, FeatureCollection> = {
  samana: samanaRaw as FeatureCollection,
  norcasia: norcasiaRaw as FeatureCollection,
  victoria: victoriaRaw as FeatureCollection,
  "la-dorada": laDoradaRaw as FeatureCollection,
};

export const CAPAS_VERSION: Record<MunicipioId, string> = {
  samana: "samana-2026-03-04-demo",
  norcasia: "norcasia-2026-03-04-demo",
  victoria: "victoria-2026-03-04-demo",
  "la-dorada": "la-dorada-2026-03-04-demo",
};

export const CAPAS_FECHA: Record<MunicipioId, string> = {
  samana: "2026-03-04",
  norcasia: "2026-03-04",
  victoria: "2026-03-04",
  "la-dorada": "2026-03-04",
};

function resolveFeatureClass(props: Record<string, unknown>): ClaseDatoBase {
  const raw = props.sensibilidad;
  if (raw === "restringido" || raw === "comunitario" || raw === "abierto") {
    return raw;
  }
  const capa = String(props.capa ?? "");
  if (capa === "biocultural") return "restringido";
  if (capa === "alertas") return "comunitario";
  return "abierto";
}

export function filterMunicipioCollection(
  collection: FeatureCollection,
  periodo: PeriodoId,
  rol: RolUsuario | null | undefined,
  ambienteAutorizado = false,
  compareMode = false,
): FeatureCollection {
  const features = collection.features.filter((feature) => {
    const props = (feature.properties ?? {}) as Record<string, unknown>;
    const capa = String(props.capa ?? "");
    const clase = resolveFeatureClass(props);

    // Filtro estricto en la capa de datos según permisos del rol
    if (!puede(rol, "ver", clase, { ambienteAutorizado })) {
      return false;
    }

    if (capa === "cobertura" && typeof props.periodo === "string") {
      if (!compareMode && props.periodo !== periodo) {
        return false;
      }
    }

    if (periodo === "2024-08" && capa === "alertas" && !compareMode) {
      return false;
    }

    return true;
  });

  return {
    type: "FeatureCollection",
    features,
  };
}

export function getAvailableLayerIds(
  collection: FeatureCollection,
  rol: RolUsuario | null | undefined,
  ambienteAutorizado = false,
): Set<LayerId> {
  const ids = new Set<LayerId>();
  for (const feature of collection.features) {
    const props = (feature.properties ?? {}) as Record<string, unknown>;
    const capa = props.capa;
    const clase = resolveFeatureClass(props);
    if (!puede(rol, "ver", clase, { ambienteAutorizado })) {
      continue;
    }
    if (
      capa === "cobertura" ||
      capa === "alertas" ||
      capa === "biodiversidad" ||
      capa === "biocultural"
    ) {
      ids.add(capa);
    }
  }
  return ids;
}

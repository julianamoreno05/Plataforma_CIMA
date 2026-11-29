import type { FeatureCollection } from "geojson";
import samanaRaw from "@/data/capas/samana.geojson";
import norcasiaRaw from "@/data/capas/norcasia.geojson";
import victoriaRaw from "@/data/capas/victoria.geojson";
import laDoradaRaw from "@/data/capas/la-dorada.geojson";
import type { LayerId, MunicipioId, PeriodoId } from "@/types/map";

// TODO: reemplazar los límites municipales aproximados y las capas de demostración
// de src/data/capas/*.geojson y public/capas/*.geojson por cartografía oficial DANE/IGAC.

export const CAPAS_POR_MUNICIPIO: Record<MunicipioId, FeatureCollection> = {
  samana: samanaRaw as FeatureCollection,
  norcasia: norcasiaRaw as FeatureCollection,
  victoria: victoriaRaw as FeatureCollection,
  "la-dorada": laDoradaRaw as FeatureCollection,
};

export function filterMunicipioCollection(
  collection: FeatureCollection,
  periodo: PeriodoId,
  allowRestricted: boolean,
): FeatureCollection {
  const features = collection.features.filter((feature) => {
    const props = feature.properties ?? {};
    const capa = String(props.capa ?? "");
    const restringido = props.sensibilidad === "restringido" || capa === "biocultural";
    if (restringido && !allowRestricted) {
      return false;
    }
    if (periodo === "2024-08" && capa === "alertas") {
      return false;
    }
    return true;
  });

  return {
    type: "FeatureCollection",
    features,
  };
}

export function getBundledCollectionFor(
  municipio: MunicipioId,
  periodo: PeriodoId,
  allowRestricted: boolean,
): FeatureCollection {
  const raw = CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana;
  return filterMunicipioCollection(raw, periodo, allowRestricted);
}

export function getAvailableLayerIds(collection: FeatureCollection): Set<LayerId> {
  const ids = new Set<LayerId>();
  for (const feature of collection.features) {
    const capa = feature.properties?.capa;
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

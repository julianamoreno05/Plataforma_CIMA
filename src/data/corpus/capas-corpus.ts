import { CAPAS_POR_MUNICIPIO } from "@/data/capas";
import { MAP_LAYERS } from "@/data/map-layers";
import { MUNICIPIOS } from "@/data/municipios";
import type { CorpusFragment, CorpusNivel } from "@/data/corpus/propuesta-cima";

function resolveNivel(raw: unknown, fallback: CorpusNivel): CorpusNivel {
  if (raw === "abierto" || raw === "comunitario" || raw === "restringido") {
    return raw;
  }
  return fallback;
}

/**
 * Construye fragmentos del corpus a partir de los metadatos de las capas
 * presentes en el GeoJSON de cada municipio.
 */
export function buildLayerCorpusFragments(): CorpusFragment[] {
  const fragments: CorpusFragment[] = [];

  for (const municipio of MUNICIPIOS) {
    const collection = CAPAS_POR_MUNICIPIO[municipio.id];
    if (!collection) {
      continue;
    }

    const seenLayers = new Set<string>();

    for (const feature of collection.features) {
      const props = feature.properties ?? {};
      const capaId = String(props.capa ?? "");
      if (capaId === "limite" || seenLayers.has(capaId)) {
        continue;
      }

      const layerDef = MAP_LAYERS.find((l) => l.id === capaId);
      if (!layerDef) {
        continue;
      }
      seenLayers.add(capaId);

      const isDemo = Boolean(props.demo) || municipio.cobertura === "minimo";
      const nivel = resolveNivel(props.sensibilidad, layerDef.sensibilidad);
      const fuente =
        municipio.cobertura === "minimo"
          ? "Datos de demostración · Metadatos de capa CIMA"
          : layerDef.fuente;

      const demoNote = isDemo
        ? "Nota: estos registros corresponden a Datos de demostración y no a mediciones de campo definitivas."
        : "";

      fragments.push({
        id: `capa-${municipio.id}-${layerDef.id}`,
        municipioId: municipio.id,
        titulo: `Capa ${layerDef.label} (${municipio.nombre})`,
        fuente,
        fecha: layerDef.fecha,
        licencia:
          nivel === "restringido"
            ? "Soberanía de datos comunitaria · Uso restringido"
            : "Abierta · Metadatos CIMA",
        version: "1.0",
        nivel,
        demo: isDemo,
        texto: `Metadatos de la capa ${layerDef.label} en ${municipio.nombre}: escala ${layerDef.escala}, unidad ${layerDef.unidad}, clasificación ${nivel}. Limitaciones: ${layerDef.limitaciones} ${demoNote}`.trim(),
      });
    }
  }

  return fragments;
}

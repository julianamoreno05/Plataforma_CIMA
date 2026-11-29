import type { FeatureCollection } from "geojson";
import capasSamanaRaw from "@/mocks/capas-samana.geojson";
import type { MunicipioId, PeriodoId } from "@/types/map";

const extraFeatures: FeatureCollection["features"] = [
  // Samaná - biocultural (restringido) & período 2024-08 delta
  {
    type: "Feature",
    properties: {
      municipio: "samana",
      capa: "biocultural",
      periodo: "2026-03",
      nombre: "Ruta de semillas criollas de Berlín",
      detalle: "Práctica comunitaria protegida de intercambio de semillas nativas (Las Semillas del Campo).",
      sensibilidad: "restringido",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-75.01, 5.44], [-74.94, 5.45], [-74.93, 5.40], [-75.0, 5.39], [-75.01, 5.44]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "samana",
      capa: "cobertura",
      periodo: "2024-08",
      nombre: "Bosque denso continuo (Línea base 2024)",
      detalle: "Cobertura boscosa sin fragmentación reciente antes de los reportes de 2026.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-75.09, 5.51], [-74.94, 5.53], [-74.87, 5.47], [-74.91, 5.38], [-75.05, 5.36], [-75.11, 5.43], [-75.09, 5.51]]],
    },
  },

  // Norcasia
  {
    type: "Feature",
    properties: {
      municipio: "norcasia",
      capa: "cobertura",
      periodo: "2026-03",
      nombre: "Bosque ribereño cuenca río La Miel",
      detalle: "Cobertura vegetal protectora alrededor del embalse Amaní y quebradas afluentes.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.94, 5.61], [-74.85, 5.62], [-74.83, 5.55], [-74.92, 5.53], [-74.94, 5.61]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "norcasia",
      capa: "biodiversidad",
      periodo: "2026-03",
      nombre: "Zona de conectividad íctica y anfibios La Miel",
      detalle: "Registros de fauna acuática y anfibios reportados en línea base Magdalena Caldense.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.91, 5.59], [-74.84, 5.60], [-74.84, 5.55], [-74.90, 5.54], [-74.91, 5.59]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "norcasia",
      capa: "alertas",
      periodo: "2026-03",
      nombre: "Alerta por posible afectación minera en quebrada",
      detalle: "Reporte comunitario de turbidez y remoción de cobertura en borde hídrico.",
    },
    geometry: { type: "Point", coordinates: [-74.885, 5.575] },
  },
  {
    type: "Feature",
    properties: {
      municipio: "norcasia",
      capa: "biocultural",
      periodo: "2026-03",
      nombre: "Sitio de manejo comunitario de agua y pesca",
      detalle: "Área de cuidado tradicional de fuentes hídricas (acceso restringido por rol).",
      sensibilidad: "restringido",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.90, 5.58], [-74.86, 5.58], [-74.86, 5.56], [-74.90, 5.56], [-74.90, 5.58]]],
    },
  },

  // Victoria
  {
    type: "Feature",
    properties: {
      municipio: "victoria",
      capa: "cobertura",
      periodo: "2026-03",
      nombre: "Bosque nativo y sistemas agroforestales de Victoria",
      detalle: "Matriz de bosque secundario bajo presión por expansión de cultivos intensivos.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.97, 5.36], [-74.87, 5.36], [-74.86, 5.28], [-74.96, 5.28], [-74.97, 5.36]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "victoria",
      capa: "biodiversidad",
      periodo: "2026-03",
      nombre: "Corredor de avifauna Vigías Ambientales",
      detalle: "179 especies de aves y flora nativa documentadas en el Magdalena Caldense.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.94, 5.34], [-74.89, 5.34], [-74.88, 5.30], [-74.93, 5.30], [-74.94, 5.34]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "victoria",
      capa: "alertas",
      periodo: "2026-03",
      nombre: "Cambio de cobertura hacia monocultivo en ladera",
      detalle: "Alerta verificada por Vigías Ambientales por Victoria; revisar nacimientos de agua.",
    },
    geometry: { type: "Point", coordinates: [-74.915, 5.32] },
  },
  {
    type: "Feature",
    properties: {
      municipio: "victoria",
      capa: "biocultural",
      periodo: "2026-03",
      nombre: "Sendero educativo y custodia ambiental de Victoria",
      detalle: "Ruta comunitaria de educación ambiental y monitoreo participativo.",
      sensibilidad: "restringido",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.93, 5.33], [-74.90, 5.33], [-74.90, 5.31], [-74.93, 5.31], [-74.93, 5.33]]],
    },
  },

  // La Dorada
  {
    type: "Feature",
    properties: {
      municipio: "ladorada",
      capa: "cobertura",
      periodo: "2026-03",
      nombre: "Pastizales y sistemas silvopastoriles",
      detalle: "Áreas ganaderas con potencial para GanaderíaRegenerativa IA y cercas vivas.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.73, 5.50], [-74.63, 5.50], [-74.62, 5.41], [-74.72, 5.41], [-74.73, 5.50]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "ladorada",
      capa: "biodiversidad",
      periodo: "2026-03",
      nombre: "Humedales y madreviejas del río Magdalena",
      detalle: "Hábitats clave de peces y aves migratorias en planicie inundable.",
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-74.68, 5.48], [-74.64, 5.48], [-74.64, 5.43], [-74.68, 5.43], [-74.68, 5.48]]],
    },
  },
  {
    type: "Feature",
    properties: {
      municipio: "ladorada",
      capa: "alertas",
      periodo: "2026-03",
      nombre: "Estrés térmico (>35 °C) en pasturas ganaderas",
      detalle: "Alerta agroclimática CHIRPS/IMERG: revisar disponibilidad de agua y sombra.",
    },
    geometry: { type: "Point", coordinates: [-74.685, 5.455] },
  },
  {
    type: "Feature",
    properties: {
      municipio: "ladorada",
      capa: "alertas",
      periodo: "2026-03",
      nombre: "Riesgo de desbordamiento quebrada La Mandinga",
      detalle: "Alerta preventiva por lluvias intensas en cuenca media.",
    },
    geometry: { type: "Point", coordinates: [-74.655, 5.438] },
  },
];

const baseSamanaFeatures: FeatureCollection["features"] = (
  capasSamanaRaw as FeatureCollection
).features.map((f) => ({
  ...f,
  properties: {
    ...f.properties,
    municipio: "samana",
    periodo: "2026-03",
  },
}));

export const ALL_TERRITORIAL_FEATURES: FeatureCollection["features"] = [
  ...baseSamanaFeatures,
  ...extraFeatures,
];

export function getFeaturesFor(
  municipio: MunicipioId,
  periodo: PeriodoId,
  allowRestricted: boolean,
): FeatureCollection {
  const features = ALL_TERRITORIAL_FEATURES.filter((feature) => {
    const props = feature.properties ?? {};
    if (props.municipio !== municipio) return false;
    if (!allowRestricted && props.capa === "biocultural") return false;
    if (periodo === "2024-08" && props.capa === "alertas") {
      // En la línea base 2024-08 no se muestran alertas de 2026-03
      return false;
    }
    if (periodo === "2024-08" && municipio === "samana" && props.capa === "cobertura") {
      return props.periodo === "2024-08";
    }
    if (periodo === "2026-03" && props.periodo === "2024-08") {
      return false;
    }
    return true;
  });

  return {
    type: "FeatureCollection",
    features,
  };
}

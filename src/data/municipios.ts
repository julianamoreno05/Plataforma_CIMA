import type { MunicipioId, MunicipioInfo } from "@/types/map";

// TODO: verificar centros y límites municipales oficiales con DANE / IGAC.
export const MUNICIPIOS: readonly MunicipioInfo[] = [
  {
    id: "samana",
    nombre: "Samaná",
    subtitulo: "Corregimientos de Florencia y Berlín",
    centro: [-74.99, 5.41],
    center: [-74.99, 5.41],
    bounds: [
      [-75.12, 5.3],
      [-74.74, 5.54],
    ],
    zoom: 11,
    cobertura: "completo",
    geojsonUrl: "/capas/samana.geojson",
    organizaciones: ["ASORURAL", "Asociación Las Semillas del Campo"],
    resumen:
      "Zona ZOMAC con bosque húmedo premontano, sistemas agroforestales y corredores hídricos.",
  },
  {
    id: "norcasia",
    nombre: "Norcasia",
    subtitulo: "Cobertura mínima (datos de demostración)",
    centro: [-74.89, 5.58],
    center: [-74.89, 5.58],
    bounds: [
      [-74.96, 5.52],
      [-74.82, 5.64],
    ],
    zoom: 11.5,
    cobertura: "minimo",
    geojsonUrl: "/capas/norcasia.geojson",
    organizaciones: ["Organizaciones rurales locales"],
    resumen:
      "Municipio con cobertura cartográfica mínima de demostración pendiente de validación DANE/IGAC.",
  },
  {
    id: "victoria",
    nombre: "Victoria",
    subtitulo: "Cobertura mínima (datos de demostración)",
    centro: [-74.9, 5.32],
    center: [-74.9, 5.32],
    bounds: [
      [-74.97, 5.26],
      [-74.83, 5.38],
    ],
    zoom: 11.5,
    cobertura: "minimo",
    geojsonUrl: "/capas/victoria.geojson",
    organizaciones: ["Organizaciones ambientales locales"],
    resumen:
      "Municipio con cobertura cartográfica mínima de demostración pendiente de validación DANE/IGAC.",
  },
  {
    id: "la-dorada",
    nombre: "La Dorada",
    subtitulo: "Cobertura mínima (datos de demostración)",
    centro: [-74.67, 5.45],
    center: [-74.67, 5.45],
    bounds: [
      [-74.75, 5.38],
      [-74.59, 5.52],
    ],
    zoom: 11.5,
    cobertura: "minimo",
    geojsonUrl: "/capas/la-dorada.geojson",
    organizaciones: ["Productores y redes locales"],
    resumen:
      "Municipio con cobertura cartográfica mínima de demostración pendiente de validación DANE/IGAC.",
  },
] as const;

export function isMunicipioId(value: string): value is MunicipioId {
  return MUNICIPIOS.some((m) => m.id === value);
}

export function findMunicipio(id: MunicipioId | string): MunicipioInfo {
  const normalized = id === "ladorada" ? "la-dorada" : id;
  return MUNICIPIOS.find((m) => m.id === normalized) ?? MUNICIPIOS[0];
}

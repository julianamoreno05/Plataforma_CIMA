import type { MunicipioId, MunicipioInfo, PeriodoId, PeriodoInfo } from "@/types/map";

export const MUNICIPIOS: readonly MunicipioInfo[] = [
  {
    id: "samana",
    nombre: "Samaná",
    subtitulo: "Corregimientos de Florencia y Berlín",
    center: [-74.99, 5.42],
    zoom: 11,
    organizaciones: ["ASORURAL", "Asociación Las Semillas del Campo"],
    resumen: "Zona ZOMAC con bosque húmedo premontano, sistemas agroforestales y corredores hídricos.",
  },
  {
    id: "norcasia",
    nombre: "Norcasia",
    subtitulo: "Cuenca del río La Miel y embalse Amaní",
    center: [-74.888, 5.575],
    zoom: 11.5,
    organizaciones: ["Asociaciones rurales de Norcasia"],
    resumen: "Zona ZOMAC con alta sensibilidad hídrica, bosque ripario y presión por extracción minera.",
  },
  {
    id: "victoria",
    nombre: "Victoria",
    subtitulo: "Piamonte y veredas de transición",
    center: [-74.912, 5.317],
    zoom: 11.5,
    organizaciones: ["Corporación Vigías Ambientales por Victoria"],
    resumen: "Transición andino-amazónica del Magdalena Caldense con alertas por expansión de monocultivos.",
  },
  {
    id: "ladorada",
    nombre: "La Dorada",
    subtitulo: "Valle del río Magdalena y quebrada La Mandinga",
    center: [-74.665, 5.454],
    zoom: 11.5,
    organizaciones: ["Productores ganaderos y redes locales"],
    resumen: "Sabanas y sistemas silvopastoriles expuestos a olas de calor (>35 °C) e inundaciones estacionales.",
  },
] as const;

export const PERIODOS: readonly PeriodoInfo[] = [
  {
    id: "2026-03",
    label: "Marzo 2026 (Actual)",
    fechaReferencia: "2026-03-04",
    descripcion: "Corte más reciente con alertas comunitarias y monitoreo satelital Sentinel-2.",
  },
  {
    id: "2024-08",
    label: "Agosto 2024 (Línea base)",
    fechaReferencia: "2024-08-12",
    descripcion: "Línea base histórica para comparar cambios de cobertura vegetal y alertas.",
  },
] as const;

export function findMunicipio(id: MunicipioId): MunicipioInfo {
  return MUNICIPIOS.find((m) => m.id === id) ?? MUNICIPIOS[0];
}

export function findPeriodo(id: PeriodoId): PeriodoInfo {
  return PERIODOS.find((p) => p.id === id) ?? PERIODOS[0];
}

import type { MunicipioId, SensibilidadNivel } from "@/types/map";

export type CorpusNivel = SensibilidadNivel;

export interface CorpusFragment {
  id: string;
  municipioId: MunicipioId | "todos";
  titulo: string;
  fuente: string;
  fecha: string;
  licencia: string;
  version: string;
  nivel: CorpusNivel;
  texto: string;
  demo?: boolean;
}

/**
 * Fragmentos verificados tomados estrictamente de la Propuesta CIMA.
 * No se incluyen cifras ni fuentes externas no documentadas.
 */
export const PROPUESTA_CIMA_FRAGMENTS: readonly CorpusFragment[] = [
  {
    id: "cima-inventario-biologico",
    municipioId: "todos",
    titulo: "Inventario de registros biológicos en La Dorada y Victoria",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Uso académico y comunitario CIMA",
    version: "1.0",
    nivel: "abierto",
    texto:
      "La Propuesta CIMA reporta un inventario de 1.291 registros biológicos en La Dorada y Victoria, distribuidos en 20 especies de peces, 17 anfibios, 19 reptiles, 179 aves, 30 mamíferos y 27 plantas vasculares.",
  },
  {
    id: "cima-chirps",
    municipioId: "todos",
    titulo: "Serie climática CHIRPS (precipitación)",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Datos satelitales públicos",
    version: "1.0",
    nivel: "abierto",
    texto:
      "El componente climático de la Propuesta CIMA utiliza la serie CHIRPS 1981-2024 con resolución espacial de 0,05° para el seguimiento histórico de precipitación.",
  },
  {
    id: "cima-gpm-imerg",
    municipioId: "todos",
    titulo: "Monitoreo de precipitación GPM IMERG",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Datos satelitales públicos",
    version: "1.0",
    nivel: "abierto",
    texto:
      "Para el seguimiento casi en tiempo real de lluvias, la Propuesta CIMA contempla datos GPM IMERG con una latencia menor a 3 h.",
  },
  {
    id: "cima-sentinel-2",
    municipioId: "todos",
    titulo: "Imágenes satelitales Sentinel-2",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Copernicus",
    version: "1.0",
    nivel: "abierto",
    texto:
      "El monitoreo de cobertura vegetal en la Propuesta CIMA emplea imágenes satelitales Sentinel-2 con resolución espacial de 10 m.",
  },
  {
    id: "cima-planet-nicfi",
    municipioId: "todos",
    titulo: "Mosaicos satelitales Planet NICFI",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Restringida al programa NICFI · Uso no comercial",
    version: "1.0",
    nivel: "abierto",
    texto:
      "Como complemento de alta resolución para bosques tropicales, la Propuesta CIMA integra mosaicos Planet NICFI con resolución espacial de 4,77 m.",
  },
  {
    id: "cima-la-dorada-clima-suelos",
    municipioId: "la-dorada",
    titulo: "Temperatura y sobreutilización de suelos en La Dorada",
    fuente: "Propuesta CIMA (referencia IGAC 2017)",
    fecha: "2025-11-18",
    licencia: "Abierta · Referencia técnica",
    version: "1.0",
    nivel: "abierto",
    texto:
      "En La Dorada, la Propuesta CIMA documenta temperaturas superiores a 35 °C y un 54 % de suelos sobreutilizados según referencia IGAC 2017.",
  },
  {
    id: "cima-norcasia-mineria",
    municipioId: "norcasia",
    titulo: "Presión por minería ilegal en Norcasia",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Referencia técnica",
    version: "1.0",
    nivel: "abierto",
    texto:
      "En Norcasia, la Propuesta CIMA identifica la minería ilegal como una presión ambiental relevante en el territorio.",
  },
  {
    id: "cima-victoria-aguacate",
    municipioId: "victoria",
    titulo: "Expansión de aguacate Hass en Victoria",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Referencia técnica",
    version: "1.0",
    nivel: "abierto",
    texto:
      "En Victoria, la Propuesta CIMA señala la expansión de aguacate Hass como una dinámica de cambio de uso del suelo relevante en el municipio.",
  },
  {
    id: "cima-samana-pnn-florencia",
    municipioId: "samana",
    titulo: "Cercanía al PNN Selva de Florencia en Samaná",
    fuente: "Propuesta CIMA",
    fecha: "2025-11-18",
    licencia: "Abierta · Referencia técnica",
    version: "1.0",
    nivel: "abierto",
    texto:
      "En Samaná, la Propuesta CIMA destaca la cercanía al Parque Nacional Natural (PNN) Selva de Florencia como un factor clave de conservación territorial.",
  },
] as const;

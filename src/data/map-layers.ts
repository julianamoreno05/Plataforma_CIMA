import type { LayerId, MapLayerDefinition } from "@/types/map";

export const MAP_LAYERS: readonly MapLayerDefinition[] = [
  {
    id: "cobertura",
    label: "Cobertura Vegetal",
    fuente: "Paquete curado · Coberturas Sentinel-2 / IDEAM",
    fecha: "2026-03-04",
    escala: "10 m (Sentinel-2)",
    unidad: "Clases de cobertura / NDVI",
    sensibilidad: "abierto",
    limitaciones: "La cobertura nubosa >20% puede reducir precisión en zonas de montaña.",
    color: "#2f7d4a",
    swatch: "fill",
  },
  {
    id: "alertas",
    label: "Alertas Tempranas",
    fuente: "Paquete curado · Reportes comunitarios CIMA + GPM IMERG",
    fecha: "2026-03-04",
    escala: "Puntual / Veredal",
    unidad: "Eventos reportados",
    sensibilidad: "comunitario",
    limitaciones: "Las alertas requieren verificación local en campo antes de tomar decisiones.",
    color: "#d97706",
    swatch: "point",
  },
  {
    id: "biodiversidad",
    label: "Biodiversidad",
    fuente: "Universidad de Caldas · Inventario Biocultural (GBIF)",
    fecha: "2025-11-18",
    escala: "Corredor biológico",
    unidad: "Riqueza de especies registradas",
    sensibilidad: "abierto",
    limitaciones: "Representa puntos de muestreo priorizados; no cubre el 100% de las veredas.",
    color: "#0f766e",
    swatch: "fill",
  },
  {
    id: "biocultural",
    label: "Patrimonio Biocultural",
    fuente: "Saberes comunitarios (ASORURAL / Semillas del Campo / Vigías)",
    fecha: "2026-02-15",
    escala: "Veredal (generalizada)",
    unidad: "Prácticas y sitios protegidos",
    sensibilidad: "restringido",
    limitaciones: "Capa protegida por soberanía de datos comunitaria. Visible solo con rol autorizado.",
    color: "#7c3aed",
    swatch: "fill",
  },
];

export const INITIAL_LAYER_VISIBILITY: Record<LayerId, boolean> = {
  cobertura: true,
  alertas: true,
  biodiversidad: true,
  biocultural: false,
};

export function findMapLayer(id: string): MapLayerDefinition | undefined {
  return MAP_LAYERS.find((layer) => layer.id === id);
}

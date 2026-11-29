export type GlossaryCategory = "satelital" | "clima" | "biodiversidad" | "gobernanza";

export interface GlossaryEntry {
  id: string;
  termino: string;
  categoria: GlossaryCategory;
  definicionCotidiana: string;
  ejemploTerritorial: string;
  noSignifica: string;
  relacionado: string;
}

export const GLOSSARY_CATEGORIES: Record<GlossaryCategory, string> = {
  satelital: "Satelital e índices",
  clima: "Clima y alertas",
  biodiversidad: "Biodiversidad y saberes",
  gobernanza: "Gobernanza y datos",
};

export const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  {
    id: "ndvi",
    termino: "Índice NDVI (Índice de Vegetación)",
    categoria: "satelital",
    definicionCotidiana:
      "Es un número entre -1 y 1 que mide qué tan verde y sana se ve la vegetación desde el satélite. Valores altos (cercanos a 0.7 o más) muestran bosque o cultivo vigoroso; valores bajos indican suelo desnudo, sequía o pérdida de vegetación.",
    ejemploTerritorial:
      "En Samaná, un descenso del NDVI de 0.72 a 0.35 en una ladera sugiere revisar en campo si hubo tala, quema o sequía.",
    noSignifica:
      "No identifica por sí solo la especie de árbol ni la causa exacta del cambio; siempre requiere verificación en territorio.",
    relacionado: "Cobertura Vegetal · Sentinel-2",
  },
  {
    id: "spi-spei",
    termino: "Índices SPI / SPEI (Sequía y Lluvias)",
    categoria: "clima",
    definicionCotidiana:
      "Comparan cuánta lluvia cayó (y cuánta agua se evapora por calor) frente al promedio histórico de la zona. Valores negativos muestran déficit de agua; valores muy altos alertan exceso de lluvias.",
    ejemploTerritorial:
      "En La Dorada, valores negativos de SPEI junto a temperaturas mayores a 35 °C ayudan a anticipar estrés en pasturas y ganado.",
    noSignifica:
      "No es un pronóstico exacto por finca; es una referencia regional para planificar agua y sombrío.",
    relacionado: "CHIRPS · GPM IMERG",
  },
  {
    id: "incertidumbre",
    termino: "Nivel de incertidumbre y abstención",
    categoria: "gobernanza",
    definicionCotidiana:
      "Indica qué tan segura está la plataforma con los datos disponibles. Si falta evidencia o las nubes tapan el satélite, el asistente prefiere decir «Me abstengo» antes que inventar una respuesta.",
    ejemploTerritorial:
      "Cuando preguntas por un dato sin soporte en Samaná o Victoria, el asistente te muestra incertidumbre Alta y sugiere consultar a un asesor.",
    noSignifica:
      "Incertidumbre Baja no significa 100% de certeza en campo; toda alerta debe revisarse localmente.",
    relacionado: "Evidencia antes que fluidez",
  },
  {
    id: "cacaosmart",
    termino: "CacaoSmart (Sistemas Agroforestales)",
    categoria: "biodiversidad",
    definicionCotidiana:
      "Herramienta de apoyo para planear cuánta sombra y qué árboles nativos acompañar con cultivos de cacao para proteger el suelo y mejorar la cosecha.",
    ejemploTerritorial:
      "En veredas de Samaná y Berlín se combina cacao con especies nativas registradas por Las Semillas del Campo.",
    noSignifica:
      "No reemplaza el criterio del productor ni es una orden obligatoria de siembra.",
    relacionado: "Agroecología · Especies nativas",
  },
  {
    id: "ganaderia-regenerativa",
    termino: "GanaderíaRegenerativa IA",
    categoria: "biodiversidad",
    definicionCotidiana:
      "Modelo que calcula cuántos animales puede sostener un potrero sin dañar el suelo, incorporando cercas vivas, árboles dispersos y bancos forrajeros.",
    ejemploTerritorial:
      "Útil en La Dorada para enfrentar épocas secas y reducir la sobreutilización del suelo.",
    noSignifica:
      "Las cifras de capacidad de carga son estimaciones; dependen del manejo real de rotación de potreros.",
    relacionado: "Sistemas silvopastoriles",
  },
  {
    id: "soberania-biocultural",
    termino: "Soberanía de datos y capa restringida",
    categoria: "gobernanza",
    definicionCotidiana:
      "Regla ética que garantiza que las comunidades deciden qué saberes, prácticas o sitios sensibles se muestran públicamente y cuáles se reservan solo para miembros autorizados.",
    ejemploTerritorial:
      "Las rutas de semillas criollas o sitios sagrados solo aparecen si ingresaste con un rol aprobado (Líder, Investigador o Admin).",
    noSignifica:
      "Que no aparezca en el mapa público no significa que no exista; está protegido por consentimiento comunitario.",
    relacionado: "Consentimiento informado · Roles",
  },
];

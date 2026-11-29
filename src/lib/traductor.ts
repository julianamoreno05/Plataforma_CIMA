import type { RespuestaAnexoB } from "@/types/chat";

export type CategoriaGlosario = "satelital" | "clima" | "mapa" | "biodiversidad" | "gobernanza";

export interface TerminoGlosario {
  id: string;
  termino: string;
  alias?: readonly string[];
  categoria: CategoriaGlosario;
  definicion: string;
  ejemploTerritorial: string;
  relacionados: readonly string[];
}

export const CATEGORIAS_GLOSARIO: Record<CategoriaGlosario, string> = {
  satelital: "Satelital e índices",
  clima: "Clima y alertas",
  mapa: "Mapas y cartografía",
  biodiversidad: "Biodiversidad y territorio",
  gobernanza: "Gobernanza e IA",
};

/**
 * Glosario territorial C3 con 32 términos verificados.
 */
export const GLOSARIO_CIMA: readonly TerminoGlosario[] = [
  {
    id: "ndvi",
    termino: "NDVI",
    alias: ["índice NDVI", "indice NDVI"],
    categoria: "satelital",
    definicion:
      "Número entre -1 y 1 que indica qué tan vigorosa y verde se observa la vegetación desde un satélite.",
    ejemploTerritorial:
      "En Samaná, una caída del NDVI entre dos fechas sugiere revisar en campo si hubo pérdida de vegetación o sequía.",
    relacionados: ["Índice espectral", "Cobertura", "Sentinel-2"],
  },
  {
    id: "indice-espectral",
    termino: "Índice espectral",
    alias: ["indice espectral", "índices espectrales", "indices espectrales"],
    categoria: "satelital",
    definicion:
      "Fórmula que combina bandas de luz captadas por un satélite para resaltar vegetación, agua o suelo desnudo.",
    ejemploTerritorial:
      "Con imágenes Sentinel-2 a 10 m se calculan índices espectrales para seguir el estado del bosque en el Magdalena Caldense.",
    relacionados: ["NDVI", "Sentinel-2", "Ráster"],
  },
  {
    id: "probabilidad",
    termino: "Probabilidad",
    alias: ["probable", "probabilidades"],
    categoria: "gobernanza",
    definicion:
      "Medida de qué tan posible es que ocurra un evento o condición; nunca equivale a certeza absoluta.",
    ejemploTerritorial:
      "Una probabilidad media de lluvia intensa en La Dorada invita a vigilar quebradas, pero no garantiza una creciente.",
    relacionados: ["Incertidumbre", "Confianza", "Alerta"],
  },
  {
    id: "spi",
    termino: "SPI",
    alias: ["índice SPI", "indice SPI"],
    categoria: "clima",
    definicion:
      "Índice Estandarizado de Precipitación que compara la lluvia de un periodo con el histórico de la zona.",
    ejemploTerritorial:
      "Calculado sobre CHIRPS (1981-2024), el SPI ayuda a identificar meses más secos o más lluviosos de lo habitual.",
    relacionados: ["SPEI", "CHIRPS", "Línea base"],
  },
  {
    id: "spei",
    termino: "SPEI",
    alias: ["índice SPEI", "indice SPEI"],
    categoria: "clima",
    definicion:
      "Índice de sequía que combina lluvia y evaporación causada por la temperatura del aire.",
    ejemploTerritorial:
      "En La Dorada, donde se registran temperaturas superiores a 35 °C, el SPEI complementa al SPI al considerar el calor.",
    relacionados: ["SPI", "CHIRPS", "Incertidumbre"],
  },
  {
    id: "chirps",
    termino: "CHIRPS",
    categoria: "clima",
    definicion:
      "Serie climática satelital y de estaciones que estima precipitación desde 1981 hasta 2024 a 0,05° de resolución.",
    ejemploTerritorial:
      "Sirve como referencia histórica regional de lluvias para los cuatro municipios del Magdalena Caldense.",
    relacionados: ["IMERG", "SPI", "Resolución"],
  },
  {
    id: "imerg",
    termino: "IMERG",
    alias: ["GPM IMERG"],
    categoria: "clima",
    definicion:
      "Producto satelital de precipitación (GPM IMERG) con latencia menor a 3 horas para monitoreo casi en tiempo real.",
    ejemploTerritorial:
      "Permite hacer seguimiento rápido de eventos de lluvia fuerte sin esperar semanas a consolidados mensuales.",
    relacionados: ["CHIRPS", "Latencia", "Alerta"],
  },
  {
    id: "sentinel-2",
    termino: "Sentinel-2",
    categoria: "satelital",
    definicion:
      "Satélite óptico del programa Copernicus que captura imágenes de la superficie terrestre con resolución de 10 m.",
    ejemploTerritorial:
      "Se usa como base para observar cambios de cobertura vegetal en Samaná, Norcasia, Victoria y La Dorada.",
    relacionados: ["Planet NICFI", "Resolución", "NDVI"],
  },
  {
    id: "planet-nicfi",
    termino: "Planet NICFI",
    categoria: "satelital",
    definicion:
      "Mosaicos satelitales de alta resolución (4,77 m) orientados al seguimiento de bosques tropicales.",
    ejemploTerritorial:
      "Complementa a Sentinel-2 cuando se requiere mayor detalle espacial en zonas boscosas del Magdalena Caldense.",
    relacionados: ["Sentinel-2", "Resolución", "Cobertura"],
  },
  {
    id: "resolucion",
    termino: "Resolución",
    alias: ["resolucion", "resolución espacial", "resolucion espacial"],
    categoria: "satelital",
    definicion:
      "Tamaño del detalle más pequeño que puede distinguir un satélite o una capa cartográfica (por ejemplo, 10 m o 0,05°).",
    ejemploTerritorial:
      "CHIRPS a 0,05° (~5,5 km) sirve para ver tendencias municipales, pero no para medir lluvia en una sola parcela.",
    relacionados: ["Escala", "Sentinel-2", "Ráster"],
  },
  {
    id: "cobertura",
    termino: "Cobertura",
    alias: ["cobertura vegetal", "cobertura de la tierra"],
    categoria: "mapa",
    definicion:
      "Tipo de superficie que cubre el terreno, como bosque, cultivos, pastos, agua o suelo desnudo.",
    ejemploTerritorial:
      "En Victoria, el seguimiento de cobertura ayuda a observar la expansión de aguacate Hass frente a zonas de bosque.",
    relacionados: ["Mapa de cambio", "Sentinel-2", "Capa"],
  },
  {
    id: "alerta",
    termino: "Alerta",
    alias: ["alertas", "alerta temprana", "alertas tempranas"],
    categoria: "clima",
    definicion:
      "Aviso oportuno sobre una posible situación de riesgo o cambio ambiental que requiere verificación local.",
    ejemploTerritorial:
      "Una alerta en el visor señala dónde mirar primero en campo; no constituye por sí sola una orden ni un dictamen oficial.",
    relacionados: ["Probabilidad", "Verificación en campo", "Incertidumbre"],
  },
  {
    id: "incertidumbre",
    termino: "Incertidumbre",
    categoria: "gobernanza",
    definicion:
      "Grado de duda o margen de error de un dato debido a nubes, escala, falta de muestreo o registros incompletos.",
    ejemploTerritorial:
      "Si una zona montañosa tiene muchas nubes, aumenta la incertidumbre del dato satelital y se advierte al usuario.",
    relacionados: ["Confianza", "Probabilidad", "Abstención"],
  },
  {
    id: "capa",
    termino: "Capa",
    alias: ["capas", "capa territorial", "capas territoriales"],
    categoria: "mapa",
    definicion:
      "Conjunto de datos geográficos del mismo tema (cobertura, alertas, biodiversidad) que se enciende o apaga en el mapa.",
    ejemploTerritorial:
      "En el visor puedes activar la capa de cobertura junto con alertas para cruzar visualmente ambos temas.",
    relacionados: ["GeoJSON", "Metadatos", "Escala"],
  },
  {
    id: "raster",
    termino: "Ráster",
    alias: ["raster"],
    categoria: "mapa",
    definicion:
      "Formato geográfico formado por una cuadrícula de celdas (píxeles), donde cada celda guarda un valor numérico.",
    ejemploTerritorial:
      "Las imágenes satelitales de Sentinel-2 (10 m) y las grillas de lluvia CHIRPS (0,05°) son datos de tipo ráster.",
    relacionados: ["Vector", "Resolución", "Índice espectral"],
  },
  {
    id: "vector",
    termino: "Vector",
    alias: ["vectorial", "vectores"],
    categoria: "mapa",
    definicion:
      "Formato geográfico que representa el territorio mediante puntos, líneas y polígonos con atributos.",
    ejemploTerritorial:
      "Los límites municipales, zonas de cobertura y puntos de alerta del visor CIMA se cargan en formato vector GeoJSON.",
    relacionados: ["GeoJSON", "Ráster", "Capa"],
  },
  {
    id: "geojson",
    termino: "GeoJSON",
    categoria: "mapa",
    definicion:
      "Estándar abierto en texto JSON para almacenar geometrías (puntos, líneas, polígonos) y sus propiedades.",
    ejemploTerritorial:
      "Al elegir un municipio, Plataforma CIMA guarda su archivo GeoJSON en caché local para abrir el mapa sin internet.",
    relacionados: ["Vector", "Capa", "Metadatos"],
  },
  {
    id: "escala",
    termino: "Escala",
    categoria: "mapa",
    definicion:
      "Relación entre las distancias en el mapa y las distancias reales en el terreno; define el nivel de detalle válido.",
    ejemploTerritorial:
      "Una capa regional o a escala veredal no debe usarse para definir linderos exactos entre fincas vecinas.",
    relacionados: ["Resolución", "Metadatos", "Línea base"],
  },
  {
    id: "metadatos",
    termino: "Metadatos",
    categoria: "mapa",
    definicion:
      "Ficha descriptiva de un dato o capa: indica quién lo produjo, cuándo, a qué escala, con qué licencia y sus limitaciones.",
    ejemploTerritorial:
      "Al tocar una capa en el visor, el panel de metadatos muestra fuente, fecha, unidad, clasificación y limitaciones.",
    relacionados: ["Capa", "Escala", "Corpus"],
  },
  {
    id: "abstencion",
    termino: "Abstención",
    alias: ["abstencion", "me abstengo"],
    categoria: "gobernanza",
    definicion:
      "Decisión del asistente de no responder cuando no hay evidencia suficiente en el corpus o la consulta está restringida.",
    ejemploTerritorial:
      "Si preguntas por un dato que no existe en el corpus de CIMA, el asistente se abstiene y explica el siguiente paso.",
    relacionados: ["Corpus", "Incertidumbre", "Confianza"],
  },
  {
    id: "corpus",
    termino: "Corpus",
    categoria: "gobernanza",
    definicion:
      "Conjunto cerrado y verificable de documentos y metadatos que el asistente está autorizado a citar.",
    ejemploTerritorial:
      "Cada cita del asistente debe existir en el corpus CIMA (Propuesta CIMA y metadatos de capas); si no, se descarta.",
    relacionados: ["Abstención", "Metadatos", "Confianza"],
  },
  {
    id: "confianza",
    termino: "Confianza",
    alias: ["nivel de confianza"],
    categoria: "gobernanza",
    definicion:
      "Indicador (Baja, Media o Alta) calculado según la relevancia y el número de fuentes verificadas que respaldan una respuesta.",
    ejemploTerritorial:
      "En municipios con cobertura mínima basada en datos de demostración, la confianza se mantiene en Baja.",
    relacionados: ["Incertidumbre", "Corpus", "Probabilidad"],
  },
  {
    id: "latencia",
    termino: "Latencia",
    categoria: "clima",
    definicion:
      "Tiempo que transcurre desde que ocurre un evento o captura satelital hasta que el dato está disponible para consulta.",
    ejemploTerritorial:
      "GPM IMERG tiene una latencia menor a 3 horas, lo que permite seguimiento rápido de lluvias.",
    relacionados: ["IMERG", "Alerta", "CHIRPS"],
  },
  {
    id: "linea-base",
    termino: "Línea base",
    alias: ["linea base"],
    categoria: "mapa",
    definicion:
      "Fotografía o medición inicial de referencia contra la cual se comparan cambios futuros en el territorio.",
    ejemploTerritorial:
      "En el visor puedes comparar el periodo actual con la línea base de agosto de 2024 para observar variaciones.",
    relacionados: ["Mapa de cambio", "Cobertura", "SPI"],
  },
  {
    id: "mapa-de-cambio",
    termino: "Mapa de cambio",
    alias: ["mapas de cambio", "cambio de cobertura"],
    categoria: "mapa",
    definicion:
      "Comparación cartográfica entre dos fechas para identificar dónde aumentó, disminuyó o se mantuvo una cobertura.",
    ejemploTerritorial:
      "Un mapa de cambio entre dos periodos ayuda a priorizar visitas de campo, pero no determina por sí solo la causa.",
    relacionados: ["Línea base", "Cobertura", "Verificación en campo"],
  },
  {
    id: "sobreutilizacion-suelo",
    termino: "Sobreutilización del suelo",
    alias: ["sobreutilizacion del suelo", "suelos sobreutilizados"],
    categoria: "biodiversidad",
    definicion:
      "Uso del terreno más intenso de lo que soporta su vocación natural, lo que acelera erosión y pérdida de fertilidad.",
    ejemploTerritorial:
      "En La Dorada, la Propuesta CIMA cita un 54 % de suelos sobreutilizados según referencia IGAC 2017.",
    relacionados: ["Cobertura", "Línea base", "Verificación en campo"],
  },
  {
    id: "inventario-biologico",
    termino: "Inventario biológico",
    alias: ["inventario biologico", "registros biológicos", "registros biologicos"],
    categoria: "biodiversidad",
    definicion:
      "Recopilación estructurada de observaciones de fauna y flora documentadas en un territorio y periodo específicos.",
    ejemploTerritorial:
      "La Propuesta CIMA reporta 1.291 registros biológicos en La Dorada y Victoria (peces, anfibios, reptiles, aves, mamíferos y plantas vasculares).",
    relacionados: ["Corredor biológico", "PNN Selva de Florencia", "Metadatos"],
  },
  {
    id: "corredor-biologico",
    termino: "Corredor biológico",
    alias: ["corredor biologico", "corredores biológicos"],
    categoria: "biodiversidad",
    definicion:
      "Franja de vegetación que conecta fragmentos de bosque y permite el desplazamiento de fauna y semillas.",
    ejemploTerritorial:
      "La conexión entre bosques de Samaná y el PNN Selva de Florencia favorece la movilidad de especies.",
    relacionados: ["Inventario biológico", "PNN Selva de Florencia", "Cobertura"],
  },
  {
    id: "pnn-selva-florencia",
    termino: "PNN Selva de Florencia",
    alias: ["Selva de Florencia"],
    categoria: "biodiversidad",
    definicion:
      "Parque Nacional Natural ubicado en Samaná, Caldas, referente clave de conservación de bosque húmedo.",
    ejemploTerritorial:
      "La Propuesta CIMA destaca la cercanía al PNN Selva de Florencia como factor estratégico para la conservación en Samaná.",
    relacionados: ["Corredor biológico", "Cobertura", "Inventario biológico"],
  },
  {
    id: "patrimonio-biocultural",
    termino: "Patrimonio biocultural",
    alias: ["biocultural"],
    categoria: "gobernanza",
    definicion:
      "Conjunto de saberes tradicionales, semillas, prácticas y sitios que vinculan a la comunidad con su biodiversidad.",
    ejemploTerritorial:
      "Las capas bioculturales se clasifican como restringidas y requieren consentimiento y rol autorizado para su consulta.",
    relacionados: ["Soberanía de datos", "Capa", "Abstención"],
  },
  {
    id: "soberania-de-datos",
    termino: "Soberanía de datos",
    alias: ["soberania de datos"],
    categoria: "gobernanza",
    definicion:
      "Principio por el cual las comunidades deciden qué datos se abren, cuáles son comunitarios y cuáles permanecen restringidos.",
    ejemploTerritorial:
      "Plataforma CIMA clasifica los datos en abierto, comunitario, restringido y derivado (que hereda la restricción más alta).",
    relacionados: ["Patrimonio biocultural", "Abstención", "Corpus"],
  },
  {
    id: "verificacion-en-campo",
    termino: "Verificación en campo",
    alias: ["verificacion en campo"],
    categoria: "gobernanza",
    definicion:
      "Confirmación directa en el territorio con actores locales antes de tomar decisiones basadas en datos satelitales o alertas.",
    ejemploTerritorial:
      "Toda alerta temprana o cambio de cobertura en el visor sugiere verificación en campo junto a la comunidad.",
    relacionados: ["Alerta", "Incertidumbre", "Mapa de cambio"],
  },
] as const;

export type TipoPlantilla = "indice" | "probabilidad" | "alerta" | "mapa_cambio";

export interface BaseTraduccionInput {
  territorio: string;
  periodo: string;
  unidad: string;
  escala: string;
  incertidumbre: string;
  limitaciones: string;
  noUsarPara?: string;
}

export interface IndiceInput extends BaseTraduccionInput {
  nombreIndice: string;
  valor: string;
  lectura: string;
  sugerencia: string;
}

export interface ProbabilidadInput extends BaseTraduccionInput {
  evento: string;
  nivelProbabilidad: string;
  sugerencia: string;
}

export interface AlertaInput extends BaseTraduccionInput {
  tipoAlerta: string;
  descripcion: string;
  sugerencia: string;
}

export interface MapaCambioInput extends BaseTraduccionInput {
  periodoBase: string;
  periodoActual: string;
  cambioObservado: string;
  sugerencia: string;
}

export interface TraduccionCotidiana {
  tipo: TipoPlantilla;
  textoPrincipal: string;
  detallesTecnicosPreservados: {
    unidad: string;
    escala: string;
    periodo: string;
    incertidumbre: string;
    limitaciones: string;
  };
  recomendacion: string;
  noUsarPara: string;
  textoCompleto: string;
}

const DEFAULT_NO_USAR_PARA: Record<TipoPlantilla, string> = {
  indice:
    "No usar para emitir diagnósticos definitivos de finca ni reemplazar una verificación en campo.",
  probabilidad:
    "No usar para asumir certeza absoluta ni tomar decisiones críticas sin seguimiento local.",
  alerta:
    "No usar para sancionar, evacuar por cuenta propia ni reemplazar a las autoridades de gestión del riesgo.",
  mapa_cambio:
    "No usar para delimitar linderos legales ni atribuir causas sin verificación en campo.",
};

function ensureNoUsarPara(custom: string | undefined, tipo: TipoPlantilla): string {
  const value = custom?.trim();
  if (!value) {
    return DEFAULT_NO_USAR_PARA[tipo];
  }
  return value.toLocaleLowerCase("es").startsWith("no usar para")
    ? value
    : `No usar para: ${value}`;
}

function buildTraduccion(
  tipo: TipoPlantilla,
  textoPrincipal: string,
  input: BaseTraduccionInput,
  recomendacion: string,
): TraduccionCotidiana {
  const noUsarPara = ensureNoUsarPara(input.noUsarPara, tipo);
  const detallesTecnicosPreservados = {
    unidad: input.unidad,
    escala: input.escala,
    periodo: input.periodo,
    incertidumbre: input.incertidumbre,
    limitaciones: input.limitaciones,
  };

  const textoCompleto = [
    textoPrincipal,
    `Datos de referencia — Periodo: ${input.periodo} | Unidad: ${input.unidad} | Escala: ${input.escala} | Incertidumbre: ${input.incertidumbre}.`,
    `Limitaciones: ${input.limitaciones}`,
    `Orientación sugerida (no es una orden): ${recomendacion}`,
    noUsarPara,
  ].join("\n");

  return {
    tipo,
    textoPrincipal,
    detallesTecnicosPreservados,
    recomendacion,
    noUsarPara,
    textoCompleto,
  };
}

/**
 * Plantilla determinista para índices (NDVI, SPI, SPEI, etc.).
 */
export function traducirIndice(input: IndiceInput): TraduccionCotidiana {
  const textoPrincipal = `En ${input.territorio} (${input.periodo}), el indicador ${input.nombreIndice} registra ${input.valor} (${input.unidad}). En términos sencillos, esto sugiere que ${input.lectura}.`;
  return buildTraduccion("indice", textoPrincipal, input, input.sugerencia);
}

/**
 * Plantilla determinista para probabilidades: nunca convierte probabilidad en certeza.
 */
export function traducirProbabilidad(input: ProbabilidadInput): TraduccionCotidiana {
  const textoPrincipal = `En ${input.territorio} (${input.periodo}), existe una probabilidad ${input.nivelProbabilidad} de ${input.evento} (medida en ${input.unidad}). Esto indica una posibilidad y no una certeza de que ocurra.`;
  return buildTraduccion("probabilidad", textoPrincipal, input, input.sugerencia);
}

/**
 * Plantilla determinista para alertas tempranas: nunca convierte recomendación en orden.
 */
export function traducirAlerta(input: AlertaInput): TraduccionCotidiana {
  const textoPrincipal = `En ${input.territorio} (${input.periodo}), se reporta una alerta de ${input.tipoAlerta}: ${input.descripcion}. Es un aviso preventivo sujeto a verificación en campo.`;
  return buildTraduccion("alerta", textoPrincipal, input, input.sugerencia);
}

/**
 * Plantilla determinista para mapas de cambio entre dos periodos.
 */
export function traducirMapaCambio(input: MapaCambioInput): TraduccionCotidiana {
  const textoPrincipal = `Al comparar ${input.territorio} entre la línea base (${input.periodoBase}) y el corte actual (${input.periodoActual}), el mapa de cambio sugiere: ${input.cambioObservado}.`;
  return buildTraduccion("mapa_cambio", textoPrincipal, input, input.sugerencia);
}

function detectTemplateForAnexoB(anexoB: RespuestaAnexoB): TipoPlantilla {
  const text = `${anexoB.resumen} ${anexoB.interpretacion}`.toLocaleLowerCase("es");
  if (text.includes("alerta") || text.includes("minería") || text.includes("mineria")) {
    return "alerta";
  }
  if (text.includes("cambio") || text.includes("expansión") || text.includes("expansion")) {
    return "mapa_cambio";
  }
  if (text.includes("probabil") || text.includes("posible")) {
    return "probabilidad";
  }
  return "indice";
}

/**
 * Traduce determinísticamente una RespuestaAnexoB a lenguaje cotidiano
 * preservando periodo, unidad, escala, incertidumbre, limitaciones y "No usar para…".
 */
export function traducirRespuestaAnexoB(anexoB: RespuestaAnexoB): TraduccionCotidiana {
  const [territorioPart, periodoPart] = anexoB.territorioYPeriodo.split("·").map((s) => s.trim());
  const territorio = territorioPart || "el territorio seleccionado";
  const periodo = periodoPart || "periodo consultado";

  const escala =
    anexoB.resumen.includes("10 m")
      ? "10 m (Sentinel-2)"
      : anexoB.resumen.includes("4,77 m")
        ? "4,77 m (Planet NICFI)"
        : anexoB.resumen.includes("0,05°")
          ? "0,05° (CHIRPS)"
          : "Escala municipal / documental según fuente citada";

  const unidad =
    anexoB.resumen.includes("°C")
      ? "°C y % de suelos"
      : anexoB.resumen.includes("registros biológicos")
        ? "Número de registros biológicos y especies"
        : anexoB.resumen.includes("3 h")
          ? "Horas de latencia"
          : "Unidad definida en la fuente del corpus";

  const base: BaseTraduccionInput = {
    territorio,
    periodo,
    unidad,
    escala,
    incertidumbre: `${anexoB.incertidumbre} (Confianza ${anexoB.confianza})`,
    limitaciones: anexoB.incertidumbreYLimitaciones,
  };

  const tipo = detectTemplateForAnexoB(anexoB);

  if (tipo === "alerta") {
    return traducirAlerta({
      ...base,
      tipoAlerta: "seguimiento territorial",
      descripcion: anexoB.resumen,
      sugerencia: anexoB.accionSugerida,
    });
  }

  if (tipo === "mapa_cambio") {
    return traducirMapaCambio({
      ...base,
      periodoBase: "línea base documental",
      periodoActual: periodo,
      cambioObservado: anexoB.resumen,
      sugerencia: anexoB.accionSugerida,
    });
  }

  if (tipo === "probabilidad") {
    return traducirProbabilidad({
      ...base,
      evento: anexoB.resumen,
      nivelProbabilidad: `asociada a confianza ${anexoB.confianza.toLocaleLowerCase("es")}`,
      sugerencia: anexoB.accionSugerida,
    });
  }

  return traducirIndice({
    ...base,
    nombreIndice: "referencia territorial CIMA",
    valor: anexoB.resumen,
    lectura: anexoB.interpretacion,
    sugerencia: anexoB.accionSugerida,
  });
}

export type SegmentoGlosario =
  | { tipo: "texto"; contenido: string }
  | { tipo: "termino"; contenido: string; entrada: TerminoGlosario };

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface MatcherEntry {
  pattern: string;
  entrada: TerminoGlosario;
}

const MATCHER_ENTRIES: readonly MatcherEntry[] = (() => {
  const list: MatcherEntry[] = [];
  for (const entrada of GLOSARIO_CIMA) {
    list.push({ pattern: entrada.termino, entrada });
    if (entrada.alias) {
      for (const alias of entrada.alias) {
        list.push({ pattern: alias, entrada });
      }
    }
  }
  return list.sort((a, b) => b.pattern.length - a.pattern.length);
})();

const GLOSSARY_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}])(${MATCHER_ENTRIES.map((m) => escapeRegex(m.pattern)).join("|")})(?![\\p{L}\\p{N}])`,
  "giu",
);

const LOOKUP_BY_LOWER = new Map<string, TerminoGlosario>(
  MATCHER_ENTRIES.map((m) => [m.pattern.toLocaleLowerCase("es"), m.entrada]),
);

/**
 * Segmenta un texto en fragmentos planos y términos reconocidos del glosario
 * para subrayarlos con definición interactiva en modo Cotidiano.
 */
export function segmentarConGlosario(texto: string): SegmentoGlosario[] {
  if (!texto) {
    return [];
  }

  const segmentos: SegmentoGlosario[] = [];
  let lastIndex = 0;
  GLOSSARY_REGEX.lastIndex = 0;

  let match = GLOSSARY_REGEX.exec(texto);
  while (match !== null) {
    const start = match.index;
    const matchedText = match[0];

    if (start > lastIndex) {
      segmentos.push({ tipo: "texto", contenido: texto.slice(lastIndex, start) });
    }

    const entrada = LOOKUP_BY_LOWER.get(matchedText.toLocaleLowerCase("es"));
    if (entrada) {
      segmentos.push({ tipo: "termino", contenido: matchedText, entrada });
    } else {
      segmentos.push({ tipo: "texto", contenido: matchedText });
    }

    lastIndex = start + matchedText.length;
    match = GLOSSARY_REGEX.exec(texto);
  }

  if (lastIndex < texto.length) {
    segmentos.push({ tipo: "texto", contenido: texto.slice(lastIndex) });
  }

  return segmentos;
}

import { ALL_TERRITORIAL_FEATURES } from "@/data/capas-territorio";
import { MAP_LAYERS } from "@/data/map-layers";
import { findMunicipio } from "@/data/territorios";
import { formatDate } from "@/lib/format";
import type { Role } from "@/types/auth";
import type { Incertidumbre } from "@/types/chat";
import type { MunicipioId } from "@/types/map";

export interface TerritorialRagResponse {
  textoTecnico: string;
  textoCotidiano: string;
  fuentes: string[];
  incertidumbre: Incertidumbre;
  abstencion: boolean;
  accionSugerida?: string;
}

interface KnowledgeDoc {
  municipio?: MunicipioId;
  restringido?: boolean;
  textoTecnico: string;
  textoCotidiano: string;
  fuente: string;
  accionSugerida: string;
  terminos: string[];
}

const ABSTENCION_RESPONSE: TerritorialRagResponse = {
  textoTecnico:
    "No hay evidencia documental o geoespacial suficiente en el corpus autorizado para responder esta consulta. Me abstengo.",
  textoCotidiano:
    "No tengo datos verificados para responder esa pregunta con seguridad. Prefiero abstenerme antes que inventar una respuesta.",
  fuentes: [],
  incertidumbre: "Alta",
  abstencion: true,
  accionSugerida: "Reformula la pregunta sobre el municipio activo o contacta a un asesor técnico.",
};

const RESTRINGIDO_RESPONSE: TerritorialRagResponse = {
  textoTecnico:
    "Consulta restringida por protocolo de soberanía de datos bioculturales. Se requiere sesión activa con rol aprobado.",
  textoCotidiano:
    "Esta información pertenece a saberes o sitios comunitarios protegidos. Debes iniciar sesión con una cuenta aprobada para consultarla.",
  fuentes: ["Protocolo de Soberanía de Datos · Plataforma CIMA"],
  incertidumbre: "Alta",
  abstencion: true,
  accionSugerida: "Inicia sesión en Ingresar o solicita acceso a tu organización comunitaria.",
};

function normalize(value: string): string {
  return value
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const STATIC_DOCS: KnowledgeDoc[] = [
  {
    municipio: "samana",
    textoTecnico:
      "Samaná (2026-03): Bosque húmedo premontano con NDVI medio 0.72 en zonas núcleo; alerta puntual de tala en bosque de niebla y deslizamiento en vía a Florencia (escala 10 m, Sentinel-2 + reportes CIMA).",
    textoCotidiano:
      "En Samaná el bosque principal se mantiene verde, pero la comunidad reportó un derrumbe en la vía a Florencia y un punto de tala en bosque de niebla que conviene revisar.",
    fuente: "Paquete curado Samaná · Sentinel-2 / ASORURAL (2026-03-04)",
    accionSugerida: "Verificar en campo el punto de alerta junto a líderes de ASORURAL.",
    terminos: ["samana", "florencia", "berlin", "bosque", "ndvi", "cobertura", "deslizamiento", "tala", "quema"],
  },
  {
    municipio: "samana",
    restringido: true,
    textoTecnico:
      "Registro biocultural protegido en Berlín, Samaná: ruta de intercambio de semillas criollas documentada con Las Semillas del Campo (consentimiento comunitario vigente).",
    textoCotidiano:
      "En Berlín (Samaná) la asociación Las Semillas del Campo resguarda rutas de semillas tradicionales que solo son visibles para miembros autorizados.",
    fuente: "Repositorio Biocultural · Las Semillas del Campo (2026-02-15)",
    accionSugerida: "Mantener reserva territorial y no compartir coordenadas fuera de la organización.",
    terminos: ["semillas", "criollas", "biocultural", "sagrado", "tradicional", "berlin"],
  },
  {
    municipio: "norcasia",
    textoTecnico:
      "Norcasia (2026-03): Bosque ribereño en la cuenca del río La Miel y embalse Amaní. Se registra alerta comunitaria por posible afectación minera y turbidez en quebrada afluente.",
    textoCotidiano:
      "En Norcasia se protege el bosque al borde del río La Miel, pero hay un aviso comunitario sobre posible minería que podría estar enturbiando una quebrada.",
    fuente: "Paquete curado Norcasia · Monitoreo hídrico CIMA (2026-03-04)",
    accionSugerida: "Revisar la calidad del agua en la quebrada y reportar evidencia en Mis notas.",
    terminos: ["norcasia", "miel", "amani", "mineria", "agua", "quebrada", "rio", "alerta", "cobertura"],
  },
  {
    municipio: "victoria",
    textoTecnico:
      "Victoria (2026-03): Corredor de avifauna (179 especies registradas en Magdalena Caldense) con alerta por cambio de cobertura hacia monocultivo en ladera.",
    textoCotidiano:
      "En Victoria los Vigías Ambientales registraron cambio de bosque nativo hacia monocultivo en una ladera, lo cual puede afectar nacimientos de agua y aves locales.",
    fuente: "Vigías Ambientales por Victoria · Inventario UCaldas/GBIF (2026-03-04)",
    accionSugerida: "Comparar el periodo 2024-08 vs 2026-03 en el mapa y revisar nacimientos de agua.",
    terminos: ["victoria", "vigias", "aguacate", "monocultivo", "aves", "biodiversidad", "cobertura", "alerta"],
  },
  {
    municipio: "ladorada",
    textoTecnico:
      "La Dorada (2026-03): Índices agroclimáticos CHIRPS/IMERG señalan estrés térmico (>35 °C) en pasturas y alerta preventiva por creciente en quebrada La Mandinga.",
    textoCotidiano:
      "En La Dorada hace mucho calor (>35 °C) lo que seca el pasto del ganado, y además hay alerta de posible creciente en la quebrada La Mandinga por lluvias fuertes.",
    fuente: "CHIRPS / GPM IMERG · Paquete curado La Dorada (2026-03-04)",
    accionSugerida: "Evaluar sombrío con GanaderíaRegenerativa IA y vigilar niveles de la quebrada.",
    terminos: ["dorada", "calor", "temperatura", "ganado", "leche", "mandinga", "inundacion", "sequia", "spei", "alerta"],
  },
  {
    textoTecnico:
      "CacaoSmart parametriza asociaciones cacao-especies nativas para optimizar sombra y conservación de suelo; GanaderíaRegenerativa IA estima capacidad de carga con cercas vivas y bancos forrajeros.",
    textoCotidiano:
      "CacaoSmart ayuda a combinar el cacao con árboles nativos que den buena sombra, y GanaderíaRegenerativa sugiere cuántos animales tener por potrero sin agotar el pasto.",
    fuente: "Modelos productivos · Propuesta Técnica CIMA",
    accionSugerida: "Usar las recomendaciones como guía junto al conocimiento de tu finca.",
    terminos: ["cacao", "cacaosmart", "ganaderia", "regenerativa", "sombra", "cultivo", "productivo", "potrero"],
  },
  {
    textoTecnico:
      "El sistema aplica control de acceso basado en roles (Líder, Investigador, Admin) y registra consultas sin respuesta para auditoría comunitaria.",
    textoCotidiano:
      "Al registrarte tu cuenta queda Pendiente hasta que un administrador la apruebe y asigne tu rol, cuidando quién puede ver información sensible.",
    fuente: "Gobernanza y Acceso · Plataforma CIMA",
    accionSugerida: "Revisa tu estado en Ingresar o solicita aprobación a tu organización.",
    terminos: ["registro", "rol", "roles", "pendiente", "permiso", "administrador", "lider", "investigador"],
  },
];

function buildFeatureDocs(municipio: MunicipioId): KnowledgeDoc[] {
  const territory = findMunicipio(municipio);
  return ALL_TERRITORIAL_FEATURES.filter((f) => f.properties?.municipio === municipio).map((f) => {
    const props = f.properties ?? {};
    const capaId = String(props.capa ?? "cobertura");
    const layer = MAP_LAYERS.find((l) => l.id === capaId);
    const nombre = String(props.nombre ?? "Elemento territorial");
    const detalle = String(props.detalle ?? "");
    const restringido = props.sensibilidad === "restringido" || capaId === "biocultural";

    return {
      municipio,
      restringido,
      textoTecnico: `[${territory.nombre}] Capa ${layer?.label ?? capaId}: ${nombre}. ${detalle} (Escala: ${layer?.escala ?? "Regional"}, Fecha: ${formatDate(layer?.fecha ?? "2026-03-04")}).`,
      textoCotidiano: `En ${territory.nombre}, en la capa de ${layer?.label ?? capaId}, está registrado «${nombre}». ${detalle}`,
      fuente: layer?.fuente ?? "Paquete curado Plataforma CIMA",
      accionSugerida: "Haz clic en el elemento en el mapa para ver sus metadatos y limitaciones.",
      terminos: [nombre, capaId, layer?.label ?? "", territory.nombre, detalle],
    };
  });
}

function scoreDoc(question: string, doc: KnowledgeDoc): number {
  let score = 0;
  for (const term of doc.terminos) {
    const tokens = normalize(term)
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    for (const token of tokens) {
      if (question.includes(token)) {
        score += 2;
      }
    }
  }
  return score;
}

export async function consultarAsistenteTerritorial(
  pregunta: string,
  municipio: MunicipioId,
  userRole: Role | null,
): Promise<TerritorialRagResponse> {
  await new Promise((resolve) => setTimeout(resolve, 350));

  const question = normalize(pregunta.trim());
  if (!question || question.length < 3) {
    return ABSTENCION_RESPONSE;
  }

  const docs = [...STATIC_DOCS, ...buildFeatureDocs(municipio)];
  const ranked = docs
    .map((doc) => {
      let score = scoreDoc(question, doc);
      if (doc.municipio === municipio && score > 0) {
        score += 2;
      }
      if (doc.municipio && doc.municipio !== municipio && !question.includes(doc.municipio)) {
        score = Math.max(0, score - 2);
      }
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    return ABSTENCION_RESPONSE;
  }

  const top = ranked.slice(0, 2);
  const needsAuth = top.some((item) => item.doc.restringido);
  if (needsAuth && userRole === null) {
    return RESTRINGIDO_RESPONSE;
  }

  const fuentes = [...new Set(top.map((item) => item.doc.fuente))];
  const maxScore = top[0].score;
  const incertidumbre: Incertidumbre = maxScore >= 6 ? "Baja" : "Media";

  return {
    textoTecnico: top.map((item) => item.doc.textoTecnico).join("\n\n"),
    textoCotidiano: top.map((item) => item.doc.textoCotidiano).join("\n\n"),
    fuentes,
    incertidumbre,
    abstencion: false,
    accionSugerida: top[0].doc.accionSugerida,
  };
}

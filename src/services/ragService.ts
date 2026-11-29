import { CAPAS_POR_MUNICIPIO } from "@/data/capas";
import { MAP_LAYERS } from "@/data/map-layers";
import { findMunicipio } from "@/data/municipios";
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
      "Datos de demostración (Samaná, 2026-03): Bosque húmedo premontano con registros simulados de cobertura y alertas puntuales en vía a Florencia y bosque de niebla.",
    textoCotidiano:
      "En Samaná (datos de demostración) el mapa muestra el bosque principal y alertas de ejemplo en la vía a Florencia y en bosque de niebla que conviene revisar en campo.",
    fuente: "Datos de demostración · Paquete curado Samaná (2026-03-04)",
    accionSugerida: "Verificar en campo los puntos de alerta junto a líderes locales.",
    terminos: ["samana", "florencia", "berlin", "bosque", "ndvi", "cobertura", "deslizamiento", "tala", "quema"],
  },
  {
    municipio: "samana",
    restringido: true,
    textoTecnico:
      "Datos de demostración · Registro biocultural protegido en Berlín: ruta de intercambio de semillas criollas con consentimiento comunitario vigente.",
    textoCotidiano:
      "En Berlín existe un registro biocultural protegido de rutas de semillas tradicionales visible únicamente para miembros autorizados.",
    fuente: "Datos de demostración · Repositorio Biocultural Comunitario (2026-02-15)",
    accionSugerida: "Mantener reserva territorial y no compartir coordenadas fuera de la organización.",
    terminos: ["semillas", "criollas", "biocultural", "sagrado", "tradicional", "berlin"],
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
      "El sistema aplica control de acceso basado en roles (visitante, lider_productor, organizacion, administrador) y registra consultas sin respuesta para auditoría comunitaria.",
    textoCotidiano:
      "Al registrarte tu cuenta queda Pendiente hasta que un administrador la apruebe y asigne tu rol, cuidando quién puede ver información sensible.",
    fuente: "Gobernanza y Acceso · Plataforma CIMA",
    accionSugerida: "Revisa tu estado en Ingresar o solicita aprobación a tu organización.",
    terminos: ["registro", "rol", "roles", "pendiente", "permiso", "administrador", "lider", "organizacion"],
  },
];

function buildFeatureDocs(municipio: MunicipioId): KnowledgeDoc[] {
  const territory = findMunicipio(municipio);
  const collection = CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana;

  return collection.features
    .filter((f) => f.properties?.capa !== "limite")
    .map((f) => {
      const props = f.properties ?? {};
      const capaId = String(props.capa ?? "cobertura");
      const layer = MAP_LAYERS.find((l) => l.id === capaId);
      const nombre = String(props.nombre ?? "Elemento territorial");
      const detalle = String(props.detalle ?? "");
      const isDemo = Boolean(props.demo);
      const restringido = props.sensibilidad === "restringido" || capaId === "biocultural";
      const demoPrefix = isDemo ? "Datos de demostración · " : "";

      return {
        municipio,
        restringido,
        textoTecnico: `[${territory.nombre}] ${demoPrefix}Capa ${layer?.label ?? capaId}: ${nombre}. ${detalle} (Escala: ${layer?.escala ?? "Regional"}, Fecha: ${formatDate(String(props.fecha ?? layer?.fecha ?? "2026-03-04"))}).`,
        textoCotidiano: `En ${territory.nombre} (${isDemo ? "datos de demostración" : "paquete curado"}), en la capa de ${layer?.label ?? capaId}, está registrado «${nombre}». ${detalle}`,
        fuente: String(props.fuente ?? layer?.fuente ?? "Datos de demostración · Plataforma CIMA"),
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

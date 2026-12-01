import Dexie, { type Table } from "dexie";
import type { RolUsuario } from "@/types/auth";
import type { ConfianzaNivel, MotivoAbstencion } from "@/types/chat";
import type { MunicipioId, SensibilidadNivel } from "@/types/map";

export type NoteCategory = "ambiental" | "productiva" | "biocultural" | "alerta" | "respuesta";
export type NoteVisibility = "privada" | "organizacion" | "publica";
export type NoteSyncStatus = "synced" | "pending";

/** Estado visible de cada ítem en Mis notas */
export type ItemEstado = "vigente" | "pendiente" | "no_sincronizado";

/** Estado de cada operación en el outbox */
export type OutboxEstado = "pendiente" | "enviando" | "sincronizado" | "conflicto" | "error";

export type OutboxTipo = "nota" | "respuesta";

export type ClaseDato = SensibilidadNivel;

export interface VersionSnapshot {
  version: number;
  titulo: string;
  contenido: string;
  updatedAt: string;
  autor: string;
  origen: "local" | "servidor";
}

export interface ConflictData {
  opId: string;
  serverVersion: number;
  serverTitulo: string;
  serverContenido: string;
  serverUpdatedAt: string;
  serverAutor: string;
}

/** Registro legacy v1 (preservado para migración sin pérdida) */
export interface TerritorialNote {
  id?: number;
  clientId: string;
  municipio: MunicipioId;
  titulo: string;
  contenido: string;
  categoria: NoteCategory;
  visibilidad: NoteVisibility;
  consentimiento: boolean;
  autor: string;
  coordenadas?: string;
  fuente?: string;
  syncStatus: NoteSyncStatus;
  createdAt: string;
}

export interface NotaRecord {
  id: string;
  municipio: MunicipioId;
  titulo: string;
  contenido: string;
  categoria: Exclude<NoteCategory, "respuesta">;
  visibilidad: NoteVisibility;
  claseDato: ClaseDato;
  consentimiento: boolean;
  autor: string;
  usuarioId: string;
  coordenadas?: string;
  version: number;
  estado: ItemEstado;
  historial: VersionSnapshot[];
  conflicto?: ConflictData | null;
  createdAt: string;
  updatedAt: string;
}

export interface RespuestaGuardadaRecord {
  id: string;
  municipio: MunicipioId;
  titulo: string;
  contenido: string;
  fuente: string;
  claseDato: ClaseDato;
  autor: string;
  usuarioId: string;
  version: number;
  estado: ItemEstado;
  historial: VersionSnapshot[];
  conflicto?: ConflictData | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutboxOp {
  opId: string;
  tipo: OutboxTipo;
  entityId: string;
  baseVersion: number;
  payload: NotaRecord | RespuestaGuardadaRecord;
  deviceId: string;
  usuarioId: string;
  createdAt: string;
  intentos: number;
  estado: OutboxEstado;
  lastError?: string;
  serverVersion?: number;
  serverPayload?: NotaRecord | RespuestaGuardadaRecord;
}

export interface LocalSyncAuditRecord {
  id?: number;
  entidadId: string;
  tipoEntidad: "nota" | "respuesta" | "sesion";
  usuarioId: string;
  usuarioNombre: string;
  accion: string;
  version: number;
  detalle?: string;
  createdAt: string;
}

export interface ConsultaObservabilidadRecord {
  id?: number;
  fecha: string;
  municipioId: MunicipioId;
  rol: RolUsuario;
  pregunta: string;
  abstencion: boolean;
  motivoAbstencion: MotivoAbstencion | null;
  numEvidencias: number;
  confianza: ConfianzaNivel;
  tiempoMs: number;
}

export function deriveClaseDato(categoria: NoteCategory, visibilidad: NoteVisibility): ClaseDato {
  if (categoria === "biocultural") {
    return "restringido";
  }
  if (visibilidad === "organizacion") {
    return "comunitario";
  }
  return "abierto";
}

class NotesDatabase extends Dexie {
  notes!: Table<TerritorialNote, number>;
  notas!: Table<NotaRecord, string>;
  respuestas!: Table<RespuestaGuardadaRecord, string>;
  outbox!: Table<OutboxOp, string>;
  auditoria!: Table<LocalSyncAuditRecord, number>;
  consultas!: Table<ConsultaObservabilidadRecord, number>;

  constructor() {
    super("cima-notes");

    this.version(1).stores({
      notes: "++id, clientId, municipio, categoria, syncStatus, createdAt",
    });

    this.version(2)
      .stores({
        notes: "++id, clientId, municipio, categoria, syncStatus, createdAt",
        notas: "id, municipio, categoria, claseDato, estado, version, updatedAt",
        respuestas: "id, municipio, claseDato, estado, version, createdAt",
        outbox: "opId, tipo, entityId, estado, createdAt",
        auditoria: "++id, entidadId, tipoEntidad, usuarioId, version, createdAt",
      })
      .upgrade(async (tx) => {
        const legacyRows = await tx.table<TerritorialNote, number>("notes").toArray();
        const notasTable = tx.table<NotaRecord, string>("notas");
        const respuestasTable = tx.table<RespuestaGuardadaRecord, string>("respuestas");
        const auditoriaTable = tx.table<LocalSyncAuditRecord, number>("auditoria");

        for (const row of legacyRows) {
          const id = row.clientId || `migrated-${row.id ?? Date.now()}`;
          const estado: ItemEstado = row.syncStatus === "synced" ? "vigente" : "pendiente";
          const claseDato = deriveClaseDato(row.categoria, row.visibilidad);
          const snapshot: VersionSnapshot = {
            version: 1,
            titulo: row.titulo,
            contenido: row.contenido,
            updatedAt: row.createdAt,
            autor: row.autor,
            origen: "local",
          };

          if (row.categoria === "respuesta") {
            const exists = await respuestasTable.get(id);
            if (!exists) {
              await respuestasTable.put({
                id,
                municipio: row.municipio,
                titulo: row.titulo,
                contenido: row.contenido,
                fuente: row.fuente ?? "Asistente CIMA",
                claseDato,
                autor: row.autor,
                usuarioId: "migrado-v1",
                version: 1,
                estado,
                historial: [snapshot],
                createdAt: row.createdAt,
                updatedAt: row.createdAt,
              });
            }
          } else {
            const exists = await notasTable.get(id);
            if (!exists) {
              await notasTable.put({
                id,
                municipio: row.municipio,
                titulo: row.titulo,
                contenido: row.contenido,
                categoria: row.categoria,
                visibilidad: row.visibilidad,
                claseDato,
                consentimiento: row.consentimiento,
                autor: row.autor,
                usuarioId: "migrado-v1",
                coordenadas: row.coordenadas,
                version: 1,
                estado,
                historial: [snapshot],
                createdAt: row.createdAt,
                updatedAt: row.createdAt,
              });
            }
          }

          await auditoriaTable.add({
            entidadId: id,
            tipoEntidad: row.categoria === "respuesta" ? "respuesta" : "nota",
            usuarioId: "migrado-v1",
            usuarioNombre: row.autor,
            accion: "migrado_v1_a_v2",
            version: 1,
            createdAt: new Date().toISOString(),
          });
        }
      });

    // v3: agrega la tabla de observabilidad de consultas sin tocar notas/respuestas/outbox/auditoria
    this.version(3).stores({
      notes: "++id, clientId, municipio, categoria, syncStatus, createdAt",
      notas: "id, municipio, categoria, claseDato, estado, version, updatedAt",
      respuestas: "id, municipio, claseDato, estado, version, createdAt",
      outbox: "opId, tipo, entityId, estado, createdAt",
      auditoria: "++id, entidadId, tipoEntidad, usuarioId, version, createdAt",
      consultas: "++id, fecha, municipioId, rol, abstencion, confianza",
    });
  }
}

let database: NotesDatabase | null = null;

export function getNotesDb(): NotesDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB no está disponible en este navegador.");
  }
  if (!database) {
    database = new NotesDatabase();
  }
  return database;
}

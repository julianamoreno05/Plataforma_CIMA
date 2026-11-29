import Dexie, { type Table } from "dexie";
import type { MunicipioId } from "@/types/map";

export type NoteCategory = "ambiental" | "productiva" | "biocultural" | "alerta" | "respuesta";
export type NoteVisibility = "privada" | "organizacion" | "publica";
export type NoteSyncStatus = "synced" | "pending";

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

class NotesDatabase extends Dexie {
  notes!: Table<TerritorialNote, number>;

  constructor() {
    super("cima-notes");
    this.version(1).stores({
      notes: "++id, clientId, municipio, categoria, syncStatus, createdAt",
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

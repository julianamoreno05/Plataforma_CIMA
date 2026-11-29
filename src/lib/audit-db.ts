import Dexie, { type Table } from "dexie";
import type { MunicipioId } from "@/types/map";

export interface AuditEntry {
  id?: number;
  pregunta: string;
  municipio: MunicipioId;
  abstencion: boolean;
  incertidumbre: "Baja" | "Media" | "Alta";
  fuentes: string[];
  createdAt: string;
}

class AuditDatabase extends Dexie {
  entries!: Table<AuditEntry, number>;

  constructor() {
    super("cima-audit");
    this.version(1).stores({
      entries: "++id, municipio, abstencion, createdAt",
    });
  }
}

let database: AuditDatabase | null = null;

export function getAuditDb(): AuditDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB no está disponible en este navegador.");
  }
  if (!database) {
    database = new AuditDatabase();
  }
  return database;
}

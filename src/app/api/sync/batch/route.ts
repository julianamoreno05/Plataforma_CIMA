import { NextResponse } from "next/server";
import { AuthConfigError, getSessionFromRequest, type VerifiedSession } from "@/lib/auth-server";
import { puede, type ClaseDatoBase } from "@/lib/permisos";

export const dynamic = "force-dynamic";

function resolveOpClass(payload: Record<string, unknown>): ClaseDatoBase {
  const raw = payload.claseDato;
  if (raw === "abierto" || raw === "comunitario" || raw === "restringido") {
    return raw;
  }
  return "abierto";
}

export interface SyncBatchOperationInput {
  opId: string;
  tipo: "nota" | "respuesta";
  entityId: string;
  baseVersion: number;
  deviceId: string;
  usuarioId: string;
  createdAt: string;
  payload: {
    id: string;
    titulo: string;
    contenido: string;
    autor: string;
    updatedAt: string;
    [key: string]: unknown;
  };
}

export interface ServerVersionHistoryItem {
  version: number;
  titulo: string;
  contenido: string;
  autor: string;
  updatedAt: string;
  deviceId: string;
}

export interface ServerStoredRecord {
  id: string;
  tipo: "nota" | "respuesta";
  version: number;
  payload: SyncBatchOperationInput["payload"];
  updatedAt: string;
  updatedBy: string;
  history: ServerVersionHistoryItem[];
}

export interface SyncBatchItemResult {
  opId: string;
  entityId: string;
  tipo: "nota" | "respuesta";
  status: "sincronizado" | "conflicto" | "error";
  version?: number;
  deduplicated?: boolean;
  serverVersion?: number;
  serverPayload?: SyncBatchOperationInput["payload"];
  history?: ServerVersionHistoryItem[];
  message?: string;
}

interface SyncMemoryStore {
  processedOps: Map<string, SyncBatchItemResult>;
  records: Map<string, ServerStoredRecord>;
}

const globalForSync = globalThis as typeof globalThis & {
  __cimaSyncMemoryStore?: SyncMemoryStore;
};

function getSyncStore(): SyncMemoryStore {
  if (!globalForSync.__cimaSyncMemoryStore) {
    globalForSync.__cimaSyncMemoryStore = {
      processedOps: new Map(),
      records: new Map(),
    };
  }
  return globalForSync.__cimaSyncMemoryStore;
}

export async function GET() {
  const store = getSyncStore();
  return NextResponse.json({
    recordsCount: store.records.size,
    processedOpsCount: store.processedOps.size,
  });
}

export async function POST(request: Request) {
  let session: VerifiedSession | null;
  try {
    session = await getSessionFromRequest(request);
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("[CIMA AUTH]", error.message);
      return NextResponse.json(
        { error: "Configuración del servidor incompleta" },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }
  if (!session) {
    return NextResponse.json(
      { error: "Sesión no válida o vencida. Vuelve a iniciar sesión para sincronizar." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: { operations?: SyncBatchOperationInput[] };
  try {
    body = (await request.json()) as { operations?: SyncBatchOperationInput[] };
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido en /api/sync/batch." },
      { status: 400 },
    );
  }

  const operations = Array.isArray(body.operations) ? body.operations : [];
  if (operations.length === 0) {
    return NextResponse.json({ results: [], hasConflicts: false }, { status: 200 });
  }

  const store = getSyncStore();
  const results: SyncBatchItemResult[] = [];
  let hasConflicts = false;

  for (const op of operations) {
    if (!op.opId || !op.entityId || !op.payload) {
      results.push({
        opId: op.opId ?? "unknown",
        entityId: op.entityId ?? "unknown",
        tipo: op.tipo ?? "nota",
        status: "error",
        message: "Operación incompleta: faltan opId, entityId o payload.",
      });
      continue;
    }

    // Autorización por rol de sesión verificada para cada operación
    const opClass = resolveOpClass(op.payload);
    const canSyncOp = puede(session.rol, "editar", opClass, {
      ambienteAutorizado: session.rol === "administrador",
    });
    if (!canSyncOp) {
      results.push({
        opId: op.opId,
        entityId: op.entityId,
        tipo: op.tipo,
        status: "error",
        message: `Tu rol (${session.rol}) no tiene permiso para sincronizar datos de clase ${opClass}.`,
      });
      continue;
    }

    // Idempotencia estricta por opId
    const previous = store.processedOps.get(op.opId);
    if (previous) {
      results.push({ ...previous, deduplicated: true });
      if (previous.status === "conflicto") {
        hasConflicts = true;
      }
      continue;
    }

    const existing = store.records.get(op.entityId);
    const nowIso = new Date().toISOString();

    if (existing) {
      // Conflicto de versión: dos ediciones partieron de la misma versión o versión desactualizada
      if (op.baseVersion !== existing.version) {
        hasConflicts = true;
        const conflictResult: SyncBatchItemResult = {
          opId: op.opId,
          entityId: op.entityId,
          tipo: op.tipo,
          status: "conflicto",
          serverVersion: existing.version,
          serverPayload: existing.payload,
          history: existing.history,
          message: `Conflicto de versión: enviaste base v${op.baseVersion}, pero el servidor está en v${existing.version}.`,
        };
        store.processedOps.set(op.opId, conflictResult);
        results.push(conflictResult);
        continue;
      }

      const nextVersion = existing.version + 1;
      const updatedPayload = {
        ...op.payload,
        version: nextVersion,
        updatedAt: op.payload.updatedAt || nowIso,
      };
      const nextHistory: ServerVersionHistoryItem[] = [
        ...existing.history,
        {
          version: nextVersion,
          titulo: updatedPayload.titulo,
          contenido: updatedPayload.contenido,
          autor: updatedPayload.autor,
          updatedAt: updatedPayload.updatedAt,
          deviceId: op.deviceId,
        },
      ];

      store.records.set(op.entityId, {
        ...existing,
        version: nextVersion,
        payload: updatedPayload,
        updatedAt: updatedPayload.updatedAt,
        updatedBy: op.usuarioId,
        history: nextHistory,
      });

      const okResult: SyncBatchItemResult = {
        opId: op.opId,
        entityId: op.entityId,
        tipo: op.tipo,
        status: "sincronizado",
        version: nextVersion,
        serverPayload: updatedPayload,
      };
      store.processedOps.set(op.opId, okResult);
      results.push(okResult);
    } else {
      const initialVersion = Math.max(1, op.baseVersion + 1);
      const createdPayload = {
        ...op.payload,
        version: initialVersion,
        updatedAt: op.payload.updatedAt || nowIso,
      };
      const record: ServerStoredRecord = {
        id: op.entityId,
        tipo: op.tipo,
        version: initialVersion,
        payload: createdPayload,
        updatedAt: createdPayload.updatedAt,
        updatedBy: op.usuarioId,
        history: [
          {
            version: initialVersion,
            titulo: createdPayload.titulo,
            contenido: createdPayload.contenido,
            autor: createdPayload.autor,
            updatedAt: createdPayload.updatedAt,
            deviceId: op.deviceId,
          },
        ],
      };

      store.records.set(op.entityId, record);

      const okResult: SyncBatchItemResult = {
        opId: op.opId,
        entityId: op.entityId,
        tipo: op.tipo,
        status: "sincronizado",
        version: initialVersion,
        serverPayload: createdPayload,
      };
      store.processedOps.set(op.opId, okResult);
      results.push(okResult);
    }
  }

  return NextResponse.json(
    { results, hasConflicts },
    { status: hasConflicts ? 409 : 200 },
  );
}

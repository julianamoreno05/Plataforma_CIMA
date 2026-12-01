"use client";

import type { SyncBatchItemResult } from "@/app/api/sync/batch/route";
import { DATA_CACHE_NAME } from "@/lib/municipio-cache";
import {
  deriveClaseDato,
  getNotesDb,
  type ClaseDato,
  type NotaRecord,
  type NoteCategory,
  type NoteVisibility,
  type OutboxOp,
  type OutboxTipo,
  type RespuestaGuardadaRecord,
  type VersionSnapshot,
} from "@/lib/notes-db";
import type { MunicipioId } from "@/types/map";

const DEVICE_ID_KEY = "cima:device-id";
const BATCH_SIZE = 5;
const MAX_RETRIES = 3;

export interface SyncActor {
  usuarioId: string;
  usuarioNombre: string;
}

export interface SyncProgress {
  total: number;
  processed: number;
  synced: number;
  conflicts: number;
  errors: number;
  currentBatch: number;
  totalBatches: number;
}

export interface SyncSummary {
  total: number;
  synced: number;
  conflicts: number;
  errors: number;
  skipped?: boolean;
  authRequired?: boolean;
}

let syncInFlight = false;

export function getDeviceId(): string {
  if (typeof window === "undefined") {
    return "server";
  }
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) {
      return existing;
    }
    const created = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return "device-local";
  }
}

async function logAudit(entry: {
  entidadId: string;
  tipoEntidad: "nota" | "respuesta" | "sesion";
  actor: SyncActor;
  accion: string;
  version: number;
  detalle?: string;
}) {
  try {
    await getNotesDb().auditoria.add({
      entidadId: entry.entidadId,
      tipoEntidad: entry.tipoEntidad,
      usuarioId: entry.actor.usuarioId,
      usuarioNombre: entry.actor.usuarioNombre,
      accion: entry.accion,
      version: entry.version,
      detalle: entry.detalle,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Ignore IndexedDB errors
  }
}

export async function saveNotaLocal(params: {
  municipio: MunicipioId;
  titulo: string;
  contenido: string;
  categoria: Exclude<NoteCategory, "respuesta">;
  visibilidad: NoteVisibility;
  coordenadas?: string;
  actor: SyncActor;
}): Promise<NotaRecord> {
  const db = getNotesDb();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const claseDato = deriveClaseDato(params.categoria, params.visibilidad);

  const snapshot: VersionSnapshot = {
    version: 0,
    titulo: params.titulo,
    contenido: params.contenido,
    updatedAt: now,
    autor: params.actor.usuarioNombre,
    origen: "local",
  };

  const nota: NotaRecord = {
    id,
    municipio: params.municipio,
    titulo: params.titulo,
    contenido: params.contenido,
    categoria: params.categoria,
    visibilidad: params.visibilidad,
    claseDato,
    consentimiento: true,
    autor: params.actor.usuarioNombre,
    usuarioId: params.actor.usuarioId,
    coordenadas: params.coordenadas,
    version: 0,
    estado: "pendiente",
    historial: [snapshot],
    conflicto: null,
    createdAt: now,
    updatedAt: now,
  };

  const op: OutboxOp = {
    opId: crypto.randomUUID(),
    tipo: "nota",
    entityId: id,
    baseVersion: 0,
    payload: nota,
    deviceId: getDeviceId(),
    usuarioId: params.actor.usuarioId,
    createdAt: now,
    intentos: 0,
    estado: "pendiente",
  };

  await db.transaction("rw", db.notas, db.outbox, async () => {
    await db.notas.put(nota);
    await db.outbox.put(op);
  });

  await logAudit({
    entidadId: id,
    tipoEntidad: "nota",
    actor: params.actor,
    accion: "creada_local",
    version: 0,
    detalle: `Clase ${claseDato}`,
  });

  return nota;
}

export async function updateNotaLocal(params: {
  notaId: string;
  titulo: string;
  contenido: string;
  actor: SyncActor;
}): Promise<NotaRecord | null> {
  const db = getNotesDb();
  const existing = await db.notas.get(params.notaId);
  if (!existing) {
    return null;
  }

  const now = new Date().toISOString();
  const nextSnapshot: VersionSnapshot = {
    version: existing.version,
    titulo: params.titulo,
    contenido: params.contenido,
    updatedAt: now,
    autor: params.actor.usuarioNombre,
    origen: "local",
  };

  const updated: NotaRecord = {
    ...existing,
    titulo: params.titulo,
    contenido: params.contenido,
    estado: "pendiente",
    conflicto: null,
    updatedAt: now,
    historial: [...existing.historial, nextSnapshot],
  };

  const op: OutboxOp = {
    opId: crypto.randomUUID(),
    tipo: "nota",
    entityId: updated.id,
    baseVersion: existing.version,
    payload: updated,
    deviceId: getDeviceId(),
    usuarioId: params.actor.usuarioId,
    createdAt: now,
    intentos: 0,
    estado: "pendiente",
  };

  await db.transaction("rw", db.notas, db.outbox, async () => {
    await db.notas.put(updated);
    await db.outbox.put(op);
  });

  await logAudit({
    entidadId: updated.id,
    tipoEntidad: "nota",
    actor: params.actor,
    accion: "editada_local",
    version: existing.version,
  });

  return updated;
}

export async function saveRespuestaParaDespues(params: {
  municipio: MunicipioId;
  titulo: string;
  contenido: string;
  fuente: string;
  claseDato: ClaseDato;
  actor: SyncActor;
}): Promise<RespuestaGuardadaRecord> {
  const db = getNotesDb();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  const snapshot: VersionSnapshot = {
    version: 0,
    titulo: params.titulo,
    contenido: params.contenido,
    updatedAt: now,
    autor: params.actor.usuarioNombre,
    origen: "local",
  };

  const record: RespuestaGuardadaRecord = {
    id,
    municipio: params.municipio,
    titulo: params.titulo,
    contenido: params.contenido,
    fuente: params.fuente,
    claseDato: params.claseDato,
    autor: params.actor.usuarioNombre,
    usuarioId: params.actor.usuarioId,
    version: 0,
    estado: "pendiente",
    historial: [snapshot],
    conflicto: null,
    createdAt: now,
    updatedAt: now,
  };

  const op: OutboxOp = {
    opId: crypto.randomUUID(),
    tipo: "respuesta",
    entityId: id,
    baseVersion: 0,
    payload: record,
    deviceId: getDeviceId(),
    usuarioId: params.actor.usuarioId,
    createdAt: now,
    intentos: 0,
    estado: "pendiente",
  };

  await db.transaction("rw", db.respuestas, db.outbox, async () => {
    await db.respuestas.put(record);
    await db.outbox.put(op);
  });

  await logAudit({
    entidadId: id,
    tipoEntidad: "respuesta",
    actor: params.actor,
    accion: "respuesta_guardada_local",
    version: 0,
    detalle: `Clase ${params.claseDato}`,
  });

  return record;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendBatchWithBackoff(
  ops: OutboxOp[],
): Promise<{ results: SyncBatchItemResult[]; httpStatus: number }> {
  let attempt = 0;
  let lastError: unknown = null;

  while (attempt < MAX_RETRIES) {
    attempt += 1;
    try {
      const response = await fetch("/api/sync/batch", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operations: ops.map((op) => ({
            opId: op.opId,
            tipo: op.tipo,
            entityId: op.entityId,
            baseVersion: op.baseVersion,
            deviceId: op.deviceId,
            usuarioId: op.usuarioId,
            createdAt: op.createdAt,
            payload: op.payload,
          })),
        }),
      });

      // 401 = sesión vencida o no iniciada: no reintentar ni marcar como error
      if (response.status === 401) {
        return { results: [], httpStatus: 401 };
      }

      // 200 (OK) y 409 (Conflict) contienen JSON válido con resultados por ítem
      if (response.ok || response.status === 409) {
        const data = (await response.json()) as { results: SyncBatchItemResult[] };
        return { results: data.results ?? [], httpStatus: response.status };
      }

      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    if (attempt < MAX_RETRIES) {
      const backoffMs = 500 * 2 ** (attempt - 1);
      await wait(backoffMs);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Error de red en sincronización");
}

export async function syncOutbox(options?: {
  actor?: SyncActor;
  onProgress?: (progress: SyncProgress) => void;
}): Promise<SyncSummary> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { total: 0, synced: 0, conflicts: 0, errors: 0, skipped: true };
  }
  if (syncInFlight) {
    return { total: 0, synced: 0, conflicts: 0, errors: 0, skipped: true };
  }

  syncInFlight = true;
  const db = getNotesDb();
  const actor: SyncActor = options?.actor ?? {
    usuarioId: "local",
    usuarioNombre: "Sincronización automática",
  };

  let synced = 0;
  let conflicts = 0;
  let errors = 0;
  let processed = 0;

  try {
    const pendingOps = await db.outbox
      .where("estado")
      // "enviando" al iniciar = un intento anterior se interrumpió (pestaña cerrada o navegación
      // a mitad de la sincronización). Es seguro reintentar: el servidor deduplica por opId.
      .anyOf(["pendiente", "error", "enviando"])
      .sortBy("createdAt");

    const eligible = pendingOps.filter((op) => op.intentos < MAX_RETRIES + 2);
    const total = eligible.length;

    if (total === 0) {
      return { total: 0, synced: 0, conflicts: 0, errors: 0 };
    }

    const totalBatches = Math.ceil(total / BATCH_SIZE);

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex += 1) {
      const batch = eligible.slice(batchIndex * BATCH_SIZE, (batchIndex + 1) * BATCH_SIZE);

      // Marcar como enviando
      await Promise.all(
        batch.map((op) =>
          db.outbox.update(op.opId, {
            estado: "enviando",
            intentos: op.intentos + 1,
          }),
        ),
      );

      options?.onProgress?.({
        total,
        processed,
        synced,
        conflicts,
        errors,
        currentBatch: batchIndex + 1,
        totalBatches,
      });

      try {
        const { results, httpStatus } = await sendBatchWithBackoff(batch);

        if (httpStatus === 401) {
          // Sesión vencida o ausente: conservar las operaciones como pendientes sin borrar la outbox
          await Promise.all(
            batch.map((op) =>
              db.outbox.update(op.opId, {
                estado: "pendiente",
                intentos: op.intentos,
              }),
            ),
          );
          return { total, synced, conflicts, errors, authRequired: true };
        }

        for (const result of results) {
          processed += 1;
          const matchingOp = batch.find((o) => o.opId === result.opId);
          if (!matchingOp) continue;

          if (result.status === "sincronizado") {
            const newVersion = result.version ?? matchingOp.baseVersion + 1;
            synced += 1;
            // Atómico: la operación y su registro cambian juntos. Si la página se descarga
            // a mitad de la sincronización no puede quedar la cola vacía con el registro "pendiente".
            await db.transaction("rw", db.outbox, db.notas, db.respuestas, async () => {
              await db.outbox.update(matchingOp.opId, {
                estado: "sincronizado",
                serverVersion: newVersion,
                lastError: undefined,
              });

              if (matchingOp.tipo === "nota") {
                await db.notas.update(matchingOp.entityId, {
                  version: newVersion,
                  estado: "vigente",
                  conflicto: null,
                });
              } else {
                await db.respuestas.update(matchingOp.entityId, {
                  version: newVersion,
                  estado: "vigente",
                  conflicto: null,
                });
              }
            });

            await logAudit({
              entidadId: matchingOp.entityId,
              tipoEntidad: matchingOp.tipo,
              actor,
              accion: result.deduplicated ? "sincronizado_idempotente" : "sincronizado",
              version: newVersion,
            });
          } else if (result.status === "conflicto" && result.serverPayload) {
            conflicts += 1;
            const serverVersion = result.serverVersion ?? matchingOp.baseVersion + 1;
            const conflictInfo = {
              opId: matchingOp.opId,
              serverVersion,
              serverTitulo: String(result.serverPayload.titulo ?? ""),
              serverContenido: String(result.serverPayload.contenido ?? ""),
              serverUpdatedAt: String(result.serverPayload.updatedAt ?? new Date().toISOString()),
              serverAutor: String(result.serverPayload.autor ?? "Otro dispositivo"),
            };

            await db.outbox.update(matchingOp.opId, {
              estado: "conflicto",
              serverVersion,
              serverPayload: result.serverPayload as unknown as NotaRecord,
              lastError: result.message,
            });

            if (matchingOp.tipo === "nota") {
              const current = await db.notas.get(matchingOp.entityId);
              if (current) {
                await db.notas.update(matchingOp.entityId, {
                  estado: "no_sincronizado",
                  conflicto: conflictInfo,
                  historial: [
                    ...current.historial,
                    {
                      version: serverVersion,
                      titulo: conflictInfo.serverTitulo,
                      contenido: conflictInfo.serverContenido,
                      updatedAt: conflictInfo.serverUpdatedAt,
                      autor: conflictInfo.serverAutor,
                      origen: "servidor",
                    },
                  ],
                });
              }
            } else {
              const current = await db.respuestas.get(matchingOp.entityId);
              if (current) {
                await db.respuestas.update(matchingOp.entityId, {
                  estado: "no_sincronizado",
                  conflicto: conflictInfo,
                  historial: [
                    ...current.historial,
                    {
                      version: serverVersion,
                      titulo: conflictInfo.serverTitulo,
                      contenido: conflictInfo.serverContenido,
                      updatedAt: conflictInfo.serverUpdatedAt,
                      autor: conflictInfo.serverAutor,
                      origen: "servidor",
                    },
                  ],
                });
              }
            }

            await logAudit({
              entidadId: matchingOp.entityId,
              tipoEntidad: matchingOp.tipo,
              actor,
              accion: "conflicto_409_detectado",
              version: serverVersion,
              detalle: `Base local v${matchingOp.baseVersion} vs servidor v${serverVersion}`,
            });
          } else {
            errors += 1;
            await db.outbox.update(matchingOp.opId, {
              estado: "error",
              lastError: result.message ?? "Error al procesar operación",
            });
            if (matchingOp.tipo === "nota") {
              await db.notas.update(matchingOp.entityId, { estado: "no_sincronizado" });
            } else {
              await db.respuestas.update(matchingOp.entityId, { estado: "no_sincronizado" });
            }
          }
        }
      } catch (err) {
        errors += batch.length;
        processed += batch.length;
        const message = err instanceof Error ? err.message : "Error de red";
        for (const op of batch) {
          await db.outbox.update(op.opId, {
            estado: "error",
            lastError: message,
          });
          if (op.tipo === "nota") {
            await db.notas.update(op.entityId, { estado: "no_sincronizado" });
          } else {
            await db.respuestas.update(op.entityId, { estado: "no_sincronizado" });
          }
        }
      }

      options?.onProgress?.({
        total,
        processed,
        synced,
        conflicts,
        errors,
        currentBatch: batchIndex + 1,
        totalBatches,
      });
    }

    return { total, synced, conflicts, errors };
  } finally {
    syncInFlight = false;
  }
}

/**
 * Simula una edición concurrente desde otro dispositivo sobre la misma versión
 * para probar el flujo real de conflicto 409 y su resolución.
 */
export async function simularEdicionRemotaParaConflicto(nota: NotaRecord): Promise<boolean> {
  if (!navigator.onLine) {
    return false;
  }
  const now = new Date().toISOString();
  const response = await fetch("/api/sync/batch", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      operations: [
        {
          opId: crypto.randomUUID(),
          tipo: "nota",
          entityId: nota.id,
          baseVersion: nota.version,
          deviceId: "otro-dispositivo-campo",
          usuarioId: "equipo-territorial-remoto",
          createdAt: now,
          payload: {
            ...nota,
            titulo: `${nota.titulo} (revisado en servidor)`,
            contenido: `${nota.contenido}\n\n[Anotación remota concurrente desde otro dispositivo]`,
            autor: "Equipo territorial remoto",
            updatedAt: now,
          },
        },
      ],
    }),
  });
  return response.ok;
}

export async function resolveConflictKeepMine(
  entityId: string,
  tipo: OutboxTipo,
  actor: SyncActor,
): Promise<void> {
  const db = getNotesDb();
  const now = new Date().toISOString();

  if (tipo === "nota") {
    const nota = await db.notas.get(entityId);
    if (!nota || !nota.conflicto) return;
    const serverVersion = nota.conflicto.serverVersion;
    const oldOpId = nota.conflicto.opId;

    const updated: NotaRecord = {
      ...nota,
      estado: "pendiente",
      conflicto: null,
      updatedAt: now,
    };
    const newOp: OutboxOp = {
      opId: crypto.randomUUID(),
      tipo: "nota",
      entityId,
      baseVersion: serverVersion,
      payload: updated,
      deviceId: getDeviceId(),
      usuarioId: actor.usuarioId,
      createdAt: now,
      intentos: 0,
      estado: "pendiente",
    };

    await db.outbox.update(oldOpId, { estado: "sincronizado" });
    await db.notas.put(updated);
    await db.outbox.put(newOp);
    await logAudit({
      entidadId: entityId,
      tipoEntidad: "nota",
      actor,
      accion: "conflicto_resuelto_mantener_mia",
      version: serverVersion + 1,
    });
  } else {
    const resp = await db.respuestas.get(entityId);
    if (!resp || !resp.conflicto) return;
    const serverVersion = resp.conflicto.serverVersion;
    const oldOpId = resp.conflicto.opId;

    const updated: RespuestaGuardadaRecord = {
      ...resp,
      estado: "pendiente",
      conflicto: null,
      updatedAt: now,
    };
    const newOp: OutboxOp = {
      opId: crypto.randomUUID(),
      tipo: "respuesta",
      entityId,
      baseVersion: serverVersion,
      payload: updated,
      deviceId: getDeviceId(),
      usuarioId: actor.usuarioId,
      createdAt: now,
      intentos: 0,
      estado: "pendiente",
    };

    await db.outbox.update(oldOpId, { estado: "sincronizado" });
    await db.respuestas.put(updated);
    await db.outbox.put(newOp);
    await logAudit({
      entidadId: entityId,
      tipoEntidad: "respuesta",
      actor,
      accion: "conflicto_resuelto_mantener_mia",
      version: serverVersion + 1,
    });
  }

  if (navigator.onLine) {
    await syncOutbox({ actor });
  }
}

export async function resolveConflictUseServer(
  entityId: string,
  tipo: OutboxTipo,
  actor: SyncActor,
): Promise<void> {
  const db = getNotesDb();

  if (tipo === "nota") {
    const nota = await db.notas.get(entityId);
    if (!nota || !nota.conflicto) return;
    const { opId, serverVersion, serverTitulo, serverContenido, serverUpdatedAt } = nota.conflicto;

    await db.outbox.update(opId, { estado: "sincronizado" });
    await db.notas.put({
      ...nota,
      titulo: serverTitulo,
      contenido: serverContenido,
      version: serverVersion,
      estado: "vigente",
      conflicto: null,
      updatedAt: serverUpdatedAt,
    });
    await logAudit({
      entidadId: entityId,
      tipoEntidad: "nota",
      actor,
      accion: "conflicto_resuelto_usar_servidor",
      version: serverVersion,
    });
  } else {
    const resp = await db.respuestas.get(entityId);
    if (!resp || !resp.conflicto) return;
    const { opId, serverVersion, serverTitulo, serverContenido, serverUpdatedAt } = resp.conflicto;

    await db.outbox.update(opId, { estado: "sincronizado" });
    await db.respuestas.put({
      ...resp,
      titulo: serverTitulo,
      contenido: serverContenido,
      version: serverVersion,
      estado: "vigente",
      conflicto: null,
      updatedAt: serverUpdatedAt,
    });
    await logAudit({
      entidadId: entityId,
      tipoEntidad: "respuesta",
      actor,
      accion: "conflicto_resuelto_usar_servidor",
      version: serverVersion,
    });
  }
}

export async function resolveConflictKeepBoth(
  entityId: string,
  tipo: OutboxTipo,
  actor: SyncActor,
): Promise<void> {
  const db = getNotesDb();
  const now = new Date().toISOString();

  if (tipo === "nota") {
    const nota = await db.notas.get(entityId);
    if (!nota || !nota.conflicto) return;
    const { opId, serverVersion, serverTitulo, serverContenido, serverUpdatedAt } = nota.conflicto;

    // 1. Actualizar original con la versión del servidor
    await db.outbox.update(opId, { estado: "sincronizado" });
    await db.notas.put({
      ...nota,
      titulo: serverTitulo,
      contenido: serverContenido,
      version: serverVersion,
      estado: "vigente",
      conflicto: null,
      updatedAt: serverUpdatedAt,
    });

    // 2. Guardar la versión local como una copia independiente en outbox
    const copyId = crypto.randomUUID();
    const copyNota: NotaRecord = {
      ...nota,
      id: copyId,
      titulo: `${nota.titulo} (copia local)`,
      version: 0,
      estado: "pendiente",
      conflicto: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.notas.put(copyNota);
    await db.outbox.put({
      opId: crypto.randomUUID(),
      tipo: "nota",
      entityId: copyId,
      baseVersion: 0,
      payload: copyNota,
      deviceId: getDeviceId(),
      usuarioId: actor.usuarioId,
      createdAt: now,
      intentos: 0,
      estado: "pendiente",
    });

    await logAudit({
      entidadId: entityId,
      tipoEntidad: "nota",
      actor,
      accion: "conflicto_resuelto_conservar_ambas",
      version: serverVersion,
      detalle: `Copia local creada: ${copyId}`,
    });
  }

  if (navigator.onLine) {
    await syncOutbox({ actor });
  }
}

/**
 * Al cerrar sesión, elimina de IndexedDB y de la caché los datos comunitarios o restringidos.
 */
export async function purgeSensitiveLocalData(actor?: SyncActor): Promise<number> {
  let removed = 0;

  try {
    const db = getNotesDb();
    const sensitiveClasses: ClaseDato[] = ["comunitario", "restringido"];

    const sensitiveNotas = await db.notas
      .where("claseDato")
      .anyOf(sensitiveClasses)
      .toArray();
    const sensitiveResps = await db.respuestas
      .where("claseDato")
      .anyOf(sensitiveClasses)
      .toArray();

    const sensitiveIds = new Set<string>([
      ...sensitiveNotas.map((n) => n.id),
      ...sensitiveResps.map((r) => r.id),
    ]);

    removed += sensitiveNotas.length + sensitiveResps.length;

    await db.transaction(
      "rw",
      [db.notas, db.respuestas, db.outbox, db.notes, db.consultas],
      async () => {
        for (const n of sensitiveNotas) {
          await db.notas.delete(n.id);
        }
        for (const r of sensitiveResps) {
          await db.respuestas.delete(r.id);
        }
        const ops = await db.outbox.toArray();
        for (const op of ops) {
          if (
            sensitiveIds.has(op.entityId) ||
            op.payload.claseDato === "comunitario" ||
            op.payload.claseDato === "restringido"
          ) {
            await db.outbox.delete(op.opId);
          }
        }
        const legacyNotes = await db.notes.toArray();
        for (const ln of legacyNotes) {
          const cls = deriveClaseDato(ln.categoria, ln.visibilidad);
          if ((cls === "comunitario" || cls === "restringido") && ln.id !== undefined) {
            await db.notes.delete(ln.id);
          }
        }
        // Purgar también la tabla de observabilidad de consultas al cerrar sesión
        await db.consultas.clear();
      },
    );

    if (actor) {
      await logAudit({
        entidadId: "sesion",
        tipoEntidad: "sesion",
        actor,
        accion: "cierre_sesion_purga_sensibles",
        version: 0,
        detalle: `Se eliminaron ${removed} registro(s) comunitarios/restringidos de IndexedDB y caché.`,
      });
    }
  } catch {
    // Ignore storage errors
  }

  // Limpiar también la caché del Service Worker de datos territoriales
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      await window.caches.delete(DATA_CACHE_NAME);
    } catch {
      // Ignore cache API errors
    }
  }

  return removed;
}

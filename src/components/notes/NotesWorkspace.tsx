"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/municipios";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { formatDateTime } from "@/lib/format";
import {
  getNotesDb,
  type ItemEstado,
  type LocalSyncAuditRecord,
  type NotaRecord,
  type OutboxOp,
  type RespuestaGuardadaRecord,
} from "@/lib/notes-db";
import {
  resolveConflictKeepBoth,
  resolveConflictKeepMine,
  resolveConflictUseServer,
  simularEdicionRemotaParaConflicto,
  syncOutbox,
  updateNotaLocal,
  type SyncProgress,
} from "@/lib/sync-engine";
import { useAuthStore } from "@/store/auth-store";

type TabKey = "todas" | "notas" | "respuestas" | "auditoria";

const ESTADO_META: Record<ItemEstado, { label: string; className: string }> = {
  vigente: {
    label: "Vigente",
    className: "bg-emerald-50 text-emerald-900 border border-emerald-200",
  },
  pendiente: {
    label: "Pendiente",
    className: "bg-amber-100 text-amber-950 border border-amber-300",
  },
  no_sincronizado: {
    label: "No sincronizado",
    className: "bg-red-50 text-red-900 border border-red-200",
  },
};

export function NotesWorkspace() {
  const online = useOnlineStatus();
  const session = useAuthStore((state) => state.session);

  const [tab, setTab] = useState<TabKey>("todas");
  const [notas, setNotas] = useState<NotaRecord[]>([]);
  const [respuestas, setRespuestas] = useState<RespuestaGuardadaRecord[]>([]);
  const [outbox, setOutbox] = useState<OutboxOp[]>([]);
  const [auditoria, setAuditoria] = useState<LocalSyncAuditRecord[]>([]);
  const [ready, setReady] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState("");
  const [editContenido, setEditContenido] = useState("");

  const actor = useMemo(
    () => ({
      usuarioId: session?.id ?? "visitante",
      usuarioNombre: session?.nombre ?? "Visitante local",
    }),
    [session],
  );

  const reload = useCallback(async () => {
    const db = getNotesDb();
    const [notasRows, respRows, outboxRows, auditRows] = await Promise.all([
      db.notas.orderBy("updatedAt").reverse().toArray(),
      db.respuestas.orderBy("createdAt").reverse().toArray(),
      db.outbox.orderBy("createdAt").reverse().toArray(),
      db.auditoria.orderBy("createdAt").reverse().limit(50).toArray(),
    ]);
    setNotas(notasRows);
    setRespuestas(respRows);
    setOutbox(outboxRows);
    setAuditoria(auditRows);
  }, []);

  useEffect(() => {
    let active = true;
    void reload()
      .catch(() => {
        if (active) setNotice("No se pudieron cargar los datos locales de IndexedDB.");
      })
      .finally(() => {
        if (active) setReady(true);
      });

    function onOnline() {
      void handleSync();
    }
    window.addEventListener("online", onOnline);
    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  const pendingOpsCount = outbox.filter(
    (op) => op.estado === "pendiente" || op.estado === "error" || op.estado === "enviando",
  ).length;
  const conflictsCount =
    notas.filter((n) => Boolean(n.conflicto)).length +
    respuestas.filter((r) => Boolean(r.conflicto)).length;

  async function handleSync() {
    if (!online || syncing) return;
    setSyncing(true);
    setProgress(null);
    setNotice(null);
    setAuthRequired(false);

    try {
      const summary = await syncOutbox({
        actor,
        onProgress: (p) => setProgress(p),
      });
      await reload();

      if (summary.skipped) {
        return;
      }
      if (summary.authRequired) {
        setAuthRequired(true);
        return;
      }
      if (summary.total === 0) {
        setNotice("No hay operaciones pendientes en el outbox.");
      } else if (summary.conflicts > 0) {
        setNotice(
          `Sincronizados: ${summary.synced}. Se detectaron ${summary.conflicts} conflicto(s) (HTTP 409) que requieren tu decisión.`,
        );
      } else if (summary.errors > 0) {
        setNotice(
          `Sincronizados: ${summary.synced}. ${summary.errors} operación(es) quedaron con error para reintento.`,
        );
      } else {
        setNotice(
          `Sincronización completada: ${summary.synced} operación(es) enviadas sin duplicados.`,
        );
      }
    } catch {
      setNotice("No se pudo completar la sincronización por red.");
    } finally {
      setSyncing(false);
    }
  }

  function startEdit(nota: NotaRecord) {
    setEditingId(nota.id);
    setEditTitulo(nota.titulo);
    setEditContenido(nota.contenido);
  }

  async function saveEdit(notaId: string) {
    if (!editTitulo.trim() || !editContenido.trim()) return;
    await updateNotaLocal({
      notaId,
      titulo: editTitulo.trim(),
      contenido: editContenido.trim(),
      actor,
    });
    setEditingId(null);
    await reload();
    setNotice("Cambios guardados localmente y encolados en el outbox.");
  }

  async function handleSimulateConflict(nota: NotaRecord) {
    if (!online) {
      setNotice("Activa la red un momento para simular la edición remota en el servidor.");
      return;
    }
    const ok = await simularEdicionRemotaParaConflicto(nota);
    if (!ok) {
      setNotice("No se pudo simular la edición remota. Sincroniza la nota primero.");
      return;
    }
    await updateNotaLocal({
      notaId: nota.id,
      titulo: `${nota.titulo} (mi edición local)`,
      contenido: `${nota.contenido}\n\n[Edición local hecha desde la misma versión v${nota.version}]`,
      actor,
    });
    await reload();
    await handleSync();
  }

  async function handleResolve(
    entityId: string,
    tipo: "nota" | "respuesta",
    action: "mine" | "server" | "both",
  ) {
    if (action === "mine") {
      await resolveConflictKeepMine(entityId, tipo, actor);
      setNotice("Conflicto resuelto: se mantuvo tu versión y se conservó el historial.");
    } else if (action === "server") {
      await resolveConflictUseServer(entityId, tipo, actor);
      setNotice("Conflicto resuelto: se adoptó la versión del servidor conservando historial.");
    } else {
      await resolveConflictKeepBoth(entityId, tipo, actor);
      setNotice("Conflicto resuelto: se conservaron ambas versiones (servidor + copia local).");
    }
    await reload();
  }

  async function deleteNota(id: string) {
    await getNotesDb().notas.delete(id);
    await reload();
  }

  async function deleteRespuesta(id: string) {
    await getNotesDb().respuestas.delete(id);
    await reload();
  }

  const showNotas = tab === "todas" || tab === "notas";
  const showRespuestas = tab === "todas" || tab === "respuestas";

  return (
    <main className="h-full overflow-y-auto bg-background px-4 py-6 sm:px-6 sm:py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
              C4 · Offline-First y Sincronización
            </p>
            <h1 className="mt-1.5 text-2xl font-bold sm:text-3xl">Mis notas</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Anotaciones de campo y respuestas del asistente guardadas para después en IndexedDB (Dexie v2) con cola de sincronización, reintentos y resolución de conflictos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                online ? "bg-teal-soft text-teal-dark" : "bg-amber-100 text-amber-950"
              }`}
            >
              {online ? "En línea" : "Sin conexión"}
            </span>
            <Button
              type="button"
              disabled={!online || pendingOpsCount === 0 || syncing}
              onClick={() => void handleSync()}
            >
              {syncing
                ? "Sincronizando…"
                : `Sincronizar outbox (${pendingOpsCount})`}
            </Button>
          </div>
        </header>

        {/* Barra de progreso durante sincronización */}
        {syncing && progress ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-teal/30 bg-white p-4"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-foreground">
              <span>
                Enviando lote {progress.currentBatch} de {progress.totalBatches}…
              </span>
              <span>
                {progress.processed}/{progress.total} operaciones
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-background">
              <div
                className="h-full bg-teal transition-all"
                style={{
                  width: `${Math.round((progress.processed / Math.max(1, progress.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null}

        {authRequired ? (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <p className="font-medium">
              Tu sesión venció o no está activa en el servidor. Tus cambios siguen guardados como pendientes en la cola local: vuelve a iniciar sesión para sincronizarlos.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-teal px-3.5 text-xs font-bold text-white hover:bg-teal-dark"
            >
              Volver a iniciar sesión
            </Link>
          </div>
        ) : null}

        {notice ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-teal/30 bg-teal-soft px-4 py-3 text-sm font-medium text-teal-dark"
          >
            {notice}
          </p>
        ) : null}

        {conflictsCount > 0 ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900"
          >
            Tienes {conflictsCount} conflicto(s) de versión (409). Ningún dato se sobrescribió en silencio: revisa cada tarjeta y elige cómo resolverlo.
          </div>
        ) : null}

        {/* Pestañas */}
        <div
          role="tablist"
          aria-label="Secciones de Mis notas"
          className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3"
        >
          {(
            [
              ["todas", `Todas (${notas.length + respuestas.length})`],
              ["notas", `Notas de campo (${notas.length})`],
              ["respuestas", `Respuestas guardadas (${respuestas.length})`],
              ["auditoria", `Auditoría local (${auditoria.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
                tab === key
                  ? "bg-teal text-white"
                  : "border border-line bg-white text-foreground hover:bg-teal-soft"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {!ready ? (
          <p className="mt-8 text-sm text-muted">Cargando registros locales…</p>
        ) : tab === "auditoria" ? (
          <section className="mt-6 rounded-2xl border border-line bg-white p-5">
            <h2 className="text-lg font-bold">Auditoría local de versiones y sincronización</h2>
            <p className="mt-1 text-xs text-muted">
              Registro local de quién realizó cada acción, cuándo y sobre qué versión.
            </p>
            {auditoria.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Aún no hay eventos registrados.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line text-sm">
                {auditoria.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-semibold text-foreground">{item.accion}</span>
                      <span className="mx-1.5 text-muted">·</span>
                      <span className="text-xs text-muted">
                        {item.tipoEntidad} · v{item.version}
                      </span>
                      {item.detalle ? (
                        <p className="text-xs text-muted">{item.detalle}</p>
                      ) : null}
                    </div>
                    <div className="text-right text-xs text-muted">
                      <p className="font-semibold text-foreground">{item.usuarioNombre}</p>
                      <p>{formatDateTime(item.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <div className="mt-6 space-y-6">
            {showNotas && notas.length > 0 ? (
              <section aria-labelledby="sec-notas">
                <h2 id="sec-notas" className="text-sm font-bold uppercase tracking-wide text-muted">
                  Notas de campo ({notas.length})
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {notas.map((nota) => {
                    const territory = findMunicipio(nota.municipio);
                    const meta = ESTADO_META[nota.estado];
                    const isEditing = editingId === nota.id;

                    return (
                      <article
                        key={nota.id}
                        className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-bold text-teal-dark">
                              {territory.nombre} · {nota.categoria} · v{nota.version}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${meta.className}`}
                            >
                              {meta.label}
                            </span>
                          </div>

                          {isEditing ? (
                            <div className="mt-3 space-y-2.5">
                              <label className="block text-xs font-semibold text-muted">
                                Título
                                <input
                                  type="text"
                                  value={editTitulo}
                                  onChange={(e) => setEditTitulo(e.target.value)}
                                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#7B8794] px-3 text-sm text-foreground"
                                />
                              </label>
                              <label className="block text-xs font-semibold text-muted">
                                Contenido
                                <textarea
                                  rows={3}
                                  value={editContenido}
                                  onChange={(e) => setEditContenido(e.target.value)}
                                  className="mt-1 w-full rounded-lg border border-[#7B8794] p-2.5 text-sm text-foreground"
                                />
                              </label>
                              <div className="flex gap-2">
                                <Button type="button" onClick={() => void saveEdit(nota.id)}>
                                  Guardar cambios
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <h3 className="mt-3 text-lg font-bold">{nota.titulo}</h3>
                              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground">
                                {nota.contenido}
                              </p>
                            </>
                          )}

                          {/* Panel de resolución de conflicto 409 */}
                          {nota.conflicto ? (
                            <div className="mt-4 rounded-xl border border-red-300 bg-red-50/80 p-3.5 text-xs">
                              <p className="font-bold text-red-900">
                                Conflicto de versión (409): servidor en v{nota.conflicto.serverVersion}
                              </p>
                              <div className="mt-2 rounded-lg border border-red-200 bg-white p-2.5">
                                <p className="font-semibold text-foreground">
                                  Versión del servidor ({nota.conflicto.serverAutor}):
                                </p>
                                <p className="mt-0.5 font-bold">{nota.conflicto.serverTitulo}</p>
                                <p className="mt-1 whitespace-pre-line text-muted">
                                  {nota.conflicto.serverContenido}
                                </p>
                              </div>
                              <p className="mt-2 text-red-900">
                                Historial conservado: {nota.historial.length} versión(es). Elige una opción:
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleResolve(nota.id, "nota", "mine")}
                                  className="min-h-[40px] rounded-lg bg-teal px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-dark"
                                >
                                  Mantener la mía
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleResolve(nota.id, "nota", "server")}
                                  className="min-h-[40px] rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold text-foreground hover:bg-background"
                                >
                                  Usar la del servidor
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleResolve(nota.id, "nota", "both")}
                                  className="min-h-[40px] rounded-lg border border-teal bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal-dark hover:bg-white"
                                >
                                  Conservar ambas
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                          <span>
                            {nota.autor} · {nota.claseDato} · {formatDateTime(nota.updatedAt)}
                          </span>
                          <div className="flex flex-wrap items-center gap-3">
                            {!isEditing && !nota.conflicto ? (
                              <button
                                type="button"
                                onClick={() => startEdit(nota)}
                                className="font-semibold text-teal hover:underline"
                              >
                                Editar
                              </button>
                            ) : null}
                            {nota.estado === "vigente" && !nota.conflicto ? (
                              <button
                                type="button"
                                onClick={() => void handleSimulateConflict(nota)}
                                className="font-semibold text-amber-800 hover:underline"
                              >
                                Simular conflicto (409)
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void deleteNota(nota.id)}
                              className="font-semibold text-red-700 hover:underline"
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {showRespuestas && respuestas.length > 0 ? (
              <section aria-labelledby="sec-respuestas">
                <h2
                  id="sec-respuestas"
                  className="text-sm font-bold uppercase tracking-wide text-muted"
                >
                  Respuestas guardadas para después ({respuestas.length})
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {respuestas.map((resp) => {
                    const territory = findMunicipio(resp.municipio);
                    const meta = ESTADO_META[resp.estado];
                    return (
                      <article
                        key={resp.id}
                        className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-bold text-teal-dark">
                              {territory.nombre} · Respuesta · v{resp.version}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${meta.className}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <h3 className="mt-3 text-lg font-bold">{resp.titulo}</h3>
                          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground">
                            {resp.contenido}
                          </p>
                          <p className="mt-2 text-xs text-muted">
                            <span className="font-semibold">Fuente:</span> {resp.fuente}
                          </p>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                          <span>
                            {resp.autor} · {resp.claseDato} · {formatDateTime(resp.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteRespuesta(resp.id)}
                            className="font-semibold text-red-700 hover:underline"
                          >
                            Eliminar
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {((showNotas && !showRespuestas && notas.length === 0) ||
              (showRespuestas && !showNotas && respuestas.length === 0) ||
              (showNotas && showRespuestas && notas.length === 0 && respuestas.length === 0)) ? (
              <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
                <p className="text-base font-semibold text-foreground">
                  Aún no hay registros guardados en esta vista
                </p>
                <p className="mt-2 text-sm text-muted">
                  Ve al Mapa y usa «+ Anotar» o pulsa «Guardar para después» en cualquier respuesta del Asistente, incluso sin conexión.
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}

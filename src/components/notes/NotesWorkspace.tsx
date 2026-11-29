"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/territorios";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { formatDateTime } from "@/lib/format";
import { getNotesDb, type TerritorialNote } from "@/lib/notes-db";

export function NotesWorkspace() {
  const online = useOnlineStatus();
  const [notes, setNotes] = useState<TerritorialNote[]>([]);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const rows = await getNotesDb().notes.orderBy("createdAt").reverse().toArray();
    setNotes(rows);
  }, []);

  useEffect(() => {
    let active = true;
    void reload()
      .catch(() => {
        if (active) setNotice("No se pudieron cargar las notas locales.");
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const pendingCount = notes.filter((n) => n.syncStatus === "pending").length;

  async function syncPending() {
    if (!online || pendingCount === 0 || syncing) return;
    setSyncing(true);
    setNotice(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const pendingIds = notes
        .filter((n) => n.syncStatus === "pending" && n.id !== undefined)
        .map((n) => n.id as number);
      for (const id of pendingIds) {
        await getNotesDb().notes.update(id, { syncStatus: "synced" });
      }
      await reload();
      setNotice(`Se sincronizaron ${pendingIds.length} notas sin duplicación.`);
    } catch {
      setNotice("No se pudo completar la sincronización.");
    } finally {
      setSyncing(false);
    }
  }

  async function removeNote(id?: number) {
    if (id === undefined) return;
    await getNotesDb().notes.delete(id);
    await reload();
  }

  return (
    <main className="h-full overflow-y-auto bg-background px-6 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
              C4 · Offline-First
            </p>
            <h1 className="mt-1.5 text-3xl font-bold">Mis notas territoriales</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Anotaciones de campo y respuestas guardadas del asistente. Se conservan en IndexedDB aunque no tengas señal.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                online ? "bg-teal-soft text-teal-dark" : "bg-amber-100 text-amber-900"
              }`}
            >
              {online ? "En línea" : "Sin conexión"}
            </span>
            <Button
              type="button"
              disabled={!online || pendingCount === 0 || syncing}
              onClick={() => void syncPending()}
            >
              {syncing ? "Sincronizando…" : `Sincronizar pendientes (${pendingCount})`}
            </Button>
          </div>
        </header>

        {notice ? (
          <p
            role="status"
            className="mt-4 rounded-xl border border-teal/30 bg-teal-soft px-4 py-3 text-sm font-medium text-teal-dark"
          >
            {notice}
          </p>
        ) : null}

        {!ready ? (
          <p className="mt-8 text-sm text-muted">Cargando notas locales…</p>
        ) : notes.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
            <p className="text-base font-semibold text-foreground">
              Aún no tienes notas guardadas
            </p>
            <p className="mt-2 text-sm text-muted">
              Ve al Mapa y usa «+ Anotar» o guarda una respuesta desde el Asistente para verlas aquí incluso sin internet.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {notes.map((note) => {
              const territory = findMunicipio(note.municipio);
              return (
                <article
                  key={note.id ?? note.clientId}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-bold text-teal-dark">
                        {territory.nombre} · {note.categoria}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          note.syncStatus === "synced"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {note.syncStatus === "synced" ? "Sincronizada" : "Pendiente de sincronizar"}
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-bold">{note.titulo}</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground">
                      {note.contenido}
                    </p>
                    {note.fuente ? (
                      <p className="mt-2 text-xs text-muted">
                        <span className="font-semibold">Fuente:</span> {note.fuente}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                    <span>
                      {note.autor} · {note.visibilidad} · {formatDateTime(note.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void removeNote(note.id)}
                      className="font-semibold text-red-700 hover:underline"
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

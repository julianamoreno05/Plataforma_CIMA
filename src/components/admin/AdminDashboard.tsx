"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApproveRoleModal } from "@/components/admin/ApproveRoleModal";
import { PendingUsersTable } from "@/components/admin/PendingUsersTable";
import { buttonClass } from "@/components/ui/Button";
import { MAP_LAYERS } from "@/data/map-layers";
import { MUNICIPIOS } from "@/data/territorios";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import { getAuditDb, type AuditEntry } from "@/lib/audit-db";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAuthStore } from "@/store/auth-store";
import type { Role, SessionUser } from "@/types/auth";
import { roleLabel } from "@/types/auth";

type AdminTab = "usuarios" | "fuentes" | "auditoria";

export function AdminDashboard() {
  const hydrated = useAuthHydrated();
  const session = useAuthStore((state) => state.session);
  const users = useAuthStore((state) => state.users);
  const approveUser = useAuthStore((state) => state.approveUser);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>("usuarios");
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const closeModal = useCallback(() => setSelectedUserId(null), []);

  useEffect(() => {
    if (!hydrated || session?.role !== "administrador") return;
    getAuditDb()
      .entries.orderBy("createdAt")
      .reverse()
      .toArray()
      .then(setAuditEntries)
      .catch(() => undefined);
  }, [hydrated, session]);

  const pending = useMemo(
    () =>
      users
        .filter((user) => user.status === "pendiente")
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [users],
  );
  const selected = pending.find((user) => user.id === selectedUserId) ?? null;

  if (!hydrated) {
    return (
      <main className="mx-auto max-w-6xl px-8 py-12">
        <p className="text-sm text-muted">Cargando sesión…</p>
      </main>
    );
  }

  if (!session || session.role !== "administrador") {
    return <AdminAccessGate session={session} />;
  }

  function handleConfirm(role: Role) {
    if (!selected) return;
    const approved = approveUser(selected.id, role);
    setSelectedUserId(null);
    if (approved) {
      setNotice(`Se aprobó a ${selected.nombre} con el rol ${roleLabel(role)}.`);
    }
  }

  const abstenciones = auditEntries.filter((e) => e.abstencion);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 md:px-8">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal">CIMA · Gobernanza</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Dashboard del Administrador
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Gestiona solicitudes de acceso, revisa las versiones de fuentes territoriales y monitorea preguntas no respondidas por el asistente.
        </p>
      </header>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-line pb-3" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "usuarios"}
          onClick={() => setTab("usuarios")}
          className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
            tab === "usuarios" ? "bg-teal text-white" : "bg-white text-foreground hover:bg-teal-soft"
          }`}
        >
          Solicitudes ({pending.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "fuentes"}
          onClick={() => setTab("fuentes")}
          className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
            tab === "fuentes" ? "bg-teal text-white" : "bg-white text-foreground hover:bg-teal-soft"
          }`}
        >
          Fuentes y capas ({MAP_LAYERS.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "auditoria"}
          onClick={() => setTab("auditoria")}
          className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
            tab === "auditoria" ? "bg-teal text-white" : "bg-white text-foreground hover:bg-teal-soft"
          }`}
        >
          Auditoría de consultas ({auditEntries.length})
        </button>
      </div>

      {notice ? (
        <p
          role="status"
          className="mb-6 rounded-md border border-teal/30 bg-teal-soft px-4 py-3 text-sm text-teal-dark"
        >
          {notice}
        </p>
      ) : null}

      {tab === "usuarios" ? (
        <>
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 className="text-lg font-semibold">Solicitudes pendientes</h2>
            <p className="text-sm text-muted">{pending.length} pendientes</p>
          </div>
          <PendingUsersTable users={pending} onApprove={setSelectedUserId} />
        </>
      ) : null}

      {tab === "fuentes" ? (
        <section className="space-y-6">
          <div className="rounded-xl border border-line bg-white p-5">
            <h2 className="text-lg font-semibold">Estado del índice y cobertura municipal</h2>
            <p className="mt-1 text-sm text-muted">
              Territorios activos en el paquete curado v1.0:{" "}
              <span className="font-semibold text-foreground">
                {MUNICIPIOS.map((m) => m.nombre).join(", ")}
              </span>
              .
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {MAP_LAYERS.map((layer) => (
              <article key={layer.id} className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold">{layer.label}</h3>
                  <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-dark">
                    {layer.sensibilidad}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">{layer.fuente}</p>
                <p className="mt-2 text-xs text-foreground">
                  <span className="font-semibold">Escala:</span> {layer.escala} ·{" "}
                  <span className="font-semibold">Fecha:</span> {formatDate(layer.fecha)}
                </p>
                <p className="mt-2 text-xs text-amber-900">{layer.limitaciones}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {tab === "auditoria" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Consultas recientes y abstenciones</h2>
            <p className="text-sm text-muted">
              Abstenciones registradas: <span className="font-bold text-foreground">{abstenciones.length}</span>
            </p>
          </div>
          {auditEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-white p-6 text-sm text-muted">
              Aún no se han registrado consultas en el asistente durante esta sesión local.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-background text-xs uppercase text-muted">
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Municipio</th>
                    <th className="px-4 py-3">Pregunta</th>
                    <th className="px-4 py-3">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {auditEntries.map((entry) => (
                    <tr key={entry.id ?? entry.createdAt}>
                      <td className="px-4 py-3 text-xs text-muted">{formatDateTime(entry.createdAt)}</td>
                      <td className="px-4 py-3 font-medium capitalize">{entry.municipio}</td>
                      <td className="px-4 py-3">{entry.pregunta}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            entry.abstencion
                              ? "bg-amber-100 text-amber-900"
                              : "bg-teal-soft text-teal-dark"
                          }`}
                        >
                          {entry.abstencion ? "Abstención" : `Respondida (${entry.incertidumbre})`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {selected ? (
        <ApproveRoleModal user={selected} onClose={closeModal} onConfirm={handleConfirm} />
      ) : null}
    </main>
  );
}

function AdminAccessGate({ session }: { session: SessionUser | null }) {
  return (
    <main className="mx-auto max-w-xl px-8 py-16">
      <section className="rounded-xl border border-line bg-surface px-8 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal">
          Administración
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Dashboard del Administrador</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          {session
            ? `Tu sesión tiene el rol ${roleLabel(session.role)}. Esta vista está reservada al rol Administrador.`
            : "Inicia sesión con una cuenta de administrador para revisar solicitudes y asignar roles."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={session ? "/" : "/login"} className={buttonClass()}>
            {session ? "Volver al inicio" : "Ir a ingresar"}
          </Link>
        </div>
      </section>
    </main>
  );
}

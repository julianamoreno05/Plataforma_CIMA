"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApproveRoleModal } from "@/components/admin/ApproveRoleModal";
import { PendingUsersTable } from "@/components/admin/PendingUsersTable";
import { buttonClass } from "@/components/ui/Button";
import { MAP_LAYERS } from "@/data/map-layers";
import { MUNICIPIOS } from "@/data/municipios";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import {
  APP_VERSION,
  CAPAS_FECHA,
  CAPAS_VERSION,
  COMMIT,
  CORPUS_VERSION,
} from "@/lib/app-info";
import { formatDate, formatDateTime } from "@/lib/format";
import { getNotesDb, type ConsultaObservabilidadRecord } from "@/lib/notes-db";
import {
  calcularResumenObservabilidad,
  esErrorRecuperacion,
} from "@/lib/observabilidad";
import { puede } from "@/lib/permisos";
import { useAuthStore } from "@/store/auth-store";
import type { Role, RolUsuario, SessionUser } from "@/types/auth";
import { roleLabel } from "@/types/auth";

type AdminTab = "usuarios" | "fuentes" | "observabilidad";

export function AdminDashboard() {
  const hydrated = useAuthHydrated();
  const session = useAuthStore((state) => state.session);
  const users = useAuthStore((state) => state.users);
  const approveUser = useAuthStore((state) => state.approveUser);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>("observabilidad");
  const [consultas, setConsultas] = useState<ConsultaObservabilidadRecord[]>([]);
  const closeModal = useCallback(() => setSelectedUserId(null), []);

  const effectiveRol: RolUsuario = hydrated && session ? session.role : "visitante";
  const canAdmin = puede(effectiveRol, "administrar", "abierto");

  useEffect(() => {
    if (!hydrated || !canAdmin) return;
    getNotesDb()
      .consultas.orderBy("fecha")
      .reverse()
      .toArray()
      .then(setConsultas)
      .catch(() => undefined);
  }, [hydrated, canAdmin]);

  const pending = useMemo(
    () =>
      users
        .filter((user) => user.status === "pendiente")
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [users],
  );
  const selected = pending.find((user) => user.id === selectedUserId) ?? null;

  const resumen = useMemo(() => calcularResumenObservabilidad(consultas), [consultas]);
  const sinResponder = useMemo(
    () => consultas.filter((c) => c.abstencion),
    [consultas],
  );
  const erroresRecuperacion = useMemo(
    () => consultas.filter(esErrorRecuperacion),
    [consultas],
  );

  if (!hydrated) {
    return (
      <main className="mx-auto max-w-6xl px-8 py-12">
        <p className="text-sm text-muted">Cargando sesión…</p>
      </main>
    );
  }

  if (!canAdmin) {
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:px-8">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal">
          CIMA · Gobernanza y observabilidad
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Dashboard del Administrador
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Revisa la versión de las fuentes, el estado del índice, los errores de recuperación, las solicitudes sin responder y las cuentas pendientes.
        </p>
      </header>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-line pb-3" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "observabilidad"}
          onClick={() => setTab("observabilidad")}
          className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
            tab === "observabilidad"
              ? "bg-teal text-white"
              : "bg-white text-foreground hover:bg-teal-soft"
          }`}
        >
          Observabilidad ({consultas.length})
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
          Versión de fuentes ({MAP_LAYERS.length})
        </button>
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
      </div>

      {notice ? (
        <p
          role="status"
          className="mb-6 rounded-md border border-teal/30 bg-teal-soft px-4 py-3 text-sm text-teal-dark"
        >
          {notice}
        </p>
      ) : null}

      {tab === "observabilidad" ? (
        <div className="space-y-6">
          {/* (d) Resumen de observabilidad */}
          <section aria-labelledby="resumen-observabilidad-titulo">
            <h2 id="resumen-observabilidad-titulo" className="text-lg font-semibold">
              Resumen de consultas al asistente
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Total de consultas
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground" data-testid="metric-total">
                  {resumen.total}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  % de abstención
                </p>
                <p
                  className="mt-1 text-2xl font-bold text-amber-900"
                  data-testid="metric-abstencion"
                >
                  {resumen.porcentajeAbstencion}%
                </p>
                <p className="text-xs text-muted">{resumen.abstenciones} sin responder</p>
              </div>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Latencia p50
                </p>
                <p className="mt-1 text-2xl font-bold text-teal" data-testid="metric-p50">
                  {resumen.p50Ms} ms
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Latencia p95
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground" data-testid="metric-p95">
                  {resumen.p95Ms} ms
                </p>
              </div>
            </div>
          </section>

          {/* (a) Versión de fuentes */}
          <section
            aria-labelledby="version-fuentes-titulo"
            className="rounded-xl border border-line bg-white p-5"
          >
            <h2 id="version-fuentes-titulo" className="text-lg font-semibold">
              Versión de fuentes
            </h2>
            <p className="mt-1 text-xs text-muted">
              App v{APP_VERSION} ({COMMIT}) · Corpus{" "}
              <span className="font-mono font-semibold text-foreground">{CORPUS_VERSION}</span>
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {MUNICIPIOS.map((m) => (
                <div key={m.id} className="rounded-lg border border-line bg-background p-3 text-xs">
                  <p className="font-bold text-foreground">{m.nombre}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-teal-dark">
                    {CAPAS_VERSION[m.id]}
                  </p>
                  <p className="mt-0.5 text-muted">Vigencia: {formatDate(CAPAS_FECHA[m.id])}</p>
                </div>
              ))}
            </div>
          </section>

          {/* (b) Solicitudes sin responder */}
          <section
            aria-labelledby="solicitudes-sin-responder-titulo"
            className="rounded-xl border border-line bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="solicitudes-sin-responder-titulo" className="text-lg font-semibold">
                Solicitudes sin responder ({sinResponder.length})
              </h2>
              <span className="text-xs text-muted">Consultas con abstención = true</span>
            </div>
            {sinResponder.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No hay solicitudes con abstención registradas en esta sesión local.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-background text-xs uppercase text-muted">
                      <th className="px-3 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5">Municipio</th>
                      <th className="px-3 py-2.5">Pregunta (saneada)</th>
                      <th className="px-3 py-2.5">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {sinResponder.map((entry) => (
                      <tr key={entry.id ?? `${entry.fecha}-${entry.pregunta}`}>
                        <td className="px-3 py-2.5 text-xs text-muted">
                          {formatDateTime(entry.fecha)}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-semibold capitalize">
                          {entry.municipioId}
                        </td>
                        <td className="px-3 py-2.5">{entry.pregunta}</td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                            {entry.motivoAbstencion ?? "sin_evidencia"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* (c) Errores de recuperación */}
          <section
            aria-labelledby="errores-recuperacion-titulo"
            className="rounded-xl border border-line bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="errores-recuperacion-titulo" className="text-lg font-semibold">
                Errores de recuperación ({erroresRecuperacion.length})
              </h2>
              <span className="text-xs text-muted">
                Consultas sin evidencia (0 fuentes) o con confianza Baja
              </span>
            </div>
            {erroresRecuperacion.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No se registran errores de recuperación en esta sesión local.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-background text-xs uppercase text-muted">
                      <th className="px-3 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5">Pregunta (saneada)</th>
                      <th className="px-3 py-2.5">Evidencias</th>
                      <th className="px-3 py-2.5">Confianza</th>
                      <th className="px-3 py-2.5">Tiempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {erroresRecuperacion.map((entry) => (
                      <tr key={entry.id ?? `${entry.fecha}-${entry.tiempoMs}`}>
                        <td className="px-3 py-2.5 text-xs text-muted">
                          {formatDateTime(entry.fecha)}
                        </td>
                        <td className="px-3 py-2.5">{entry.pregunta}</td>
                        <td className="px-3 py-2.5 text-xs font-semibold">
                          {entry.numEvidencias}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-900">
                            {entry.confianza}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted">{entry.tiempoMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === "fuentes" ? (
        <section className="space-y-6">
          <div className="rounded-xl border border-line bg-white p-5">
            <h2 className="text-lg font-semibold">Estado del índice y cobertura municipal</h2>
            <p className="mt-1 text-sm text-muted">
              Corpus activo:{" "}
              <span className="font-mono font-semibold text-foreground">{CORPUS_VERSION}</span> ·
              Territorios:{" "}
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

      {tab === "usuarios" ? (
        <>
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 className="text-lg font-semibold">Solicitudes pendientes</h2>
            <p className="text-sm text-muted">{pending.length} pendientes</p>
          </div>
          <PendingUsersTable users={pending} onApprove={setSelectedUserId} />
        </>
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
            : "Inicia sesión con una cuenta de administrador para revisar solicitudes, observabilidad y fuentes."}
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

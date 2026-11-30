"use client";

import { useMemo } from "react";
import { CORPUS } from "@/data/corpus";
import { MAP_LAYERS } from "@/data/map-layers";
import { findMunicipio } from "@/data/municipios";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import {
  APP_VERSION,
  COMMIT,
  CORPUS_VERSION,
  getCapaVersion,
} from "@/lib/app-info";
import { formatDate } from "@/lib/format";
import { puede } from "@/lib/permisos";
import { useAuthStore } from "@/store/auth-store";
import { useTerritorioStore } from "@/store/territorio-store";
import { roleLabel, type RolUsuario } from "@/types/auth";

export function AcercaView() {
  const hydrated = useAuthHydrated();
  const session = useAuthStore((state) => state.session);
  const municipio = useTerritorioStore((state) => state.municipio);
  const territorio = findMunicipio(municipio);

  const effectiveRol: RolUsuario = hydrated && session ? session.role : "visitante";
  const ambienteAutorizado =
    hydrated &&
    session?.role === "administrador" &&
    Boolean(session.ambienteAutorizado ?? true);

  // Filtrar corpus estrictamente con puede(): nunca exponer restringido sin permiso
  const visibleCorpus = useMemo(
    () =>
      CORPUS.filter((fragment) =>
        puede(effectiveRol, "consultar", fragment.nivel, { ambienteAutorizado }),
      ),
    [effectiveRol, ambienteAutorizado],
  );

  // Filtrar capas estrictamente con puede(): nunca exponer restringido sin permiso
  const visibleLayers = useMemo(
    () =>
      MAP_LAYERS.filter((layer) =>
        puede(effectiveRol, "ver", layer.sensibilidad, { ambienteAutorizado }),
      ),
    [effectiveRol, ambienteAutorizado],
  );

  return (
    <main className="h-full overflow-y-auto bg-background px-4 py-6 sm:px-6 sm:py-8 md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
            Anexo C · Transparencia y trazabilidad
          </p>
          <h1 className="mt-1.5 text-2xl font-bold sm:text-3xl">
            Acerca de Plataforma CIMA y fuentes de datos
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
            Resumen de versiones activas, catálogo de fuentes del corpus y metadatos de capas
            autorizadas para tu rol actual ({roleLabel(effectiveRol)}).
          </p>
        </header>

        {/* Tarjetas de versión */}
        <section
          aria-label="Versiones del sistema"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Aplicación</p>
            <p className="mt-1 text-lg font-bold text-foreground">v{APP_VERSION}</p>
            <p className="font-mono text-xs text-muted">Commit: {COMMIT}</p>
          </div>
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Corpus IA</p>
            <p className="mt-1 text-base font-bold text-foreground">{CORPUS_VERSION}</p>
            <p className="text-xs text-muted">{visibleCorpus.length} fragmentos autorizados</p>
          </div>
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Territorio activo
            </p>
            <p className="mt-1 text-lg font-bold text-teal">{territorio.nombre}</p>
            <p className="text-xs text-muted">Capa: {getCapaVersion(municipio)}</p>
          </div>
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Rol activo
            </p>
            <p className="mt-1 text-base font-bold text-foreground">{roleLabel(effectiveRol)}</p>
            <p className="text-xs text-muted">Filtro de soberanía aplicado</p>
          </div>
        </section>

        {/* Tabla de fuentes del corpus */}
        <section
          aria-labelledby="tabla-corpus-titulo"
          className="rounded-2xl border border-line bg-white p-5"
        >
          <h2 id="tabla-corpus-titulo" className="text-lg font-bold">
            Fuentes del corpus del asistente ({visibleCorpus.length})
          </h2>
          <p className="mt-1 text-xs text-muted">
            Solo se muestran los fragmentos autorizados para tu rol según la matriz de permisos.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-background text-xs uppercase text-muted">
                  <th className="px-3 py-2.5">Título y fuente</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Sensibilidad</th>
                  <th className="px-3 py-2.5">Vigencia</th>
                  <th className="px-3 py-2.5">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleCorpus.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-foreground">{item.titulo}</p>
                      <p className="text-xs text-muted">{item.fuente}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium capitalize text-foreground">
                      {item.id.startsWith("capa-") ? "derivado" : item.nivel}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-bold text-teal-dark capitalize">
                        {item.nivel}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {formatDate(item.fecha)} · v{item.version}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {item.demo ? (
                        <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-950">
                          Datos de demostración
                        </span>
                      ) : (
                        <span className="text-muted">Referencia documental</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Tabla de capas cartográficas */}
        <section
          aria-labelledby="tabla-capas-titulo"
          className="rounded-2xl border border-line bg-white p-5"
        >
          <h2 id="tabla-capas-titulo" className="text-lg font-bold">
            Capas cartográficas del visor ({visibleLayers.length})
          </h2>
          <p className="mt-1 text-xs text-muted">
            Metadatos de capas autorizadas para {territorio.nombre}.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-background text-xs uppercase text-muted">
                  <th className="px-3 py-2.5">Capa y fuente</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Sensibilidad</th>
                  <th className="px-3 py-2.5">Vigencia</th>
                  <th className="px-3 py-2.5">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleLayers.map((layer) => (
                  <tr key={layer.id}>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-foreground">{layer.label}</p>
                      <p className="text-xs text-muted">
                        {layer.fuente} · {layer.escala}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium capitalize text-foreground">
                      {layer.sensibilidad}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-bold text-teal-dark capitalize">
                        {layer.sensibilidad}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {formatDate(layer.fecha)}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-950">
                        Datos de demostración
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { findMunicipio } from "@/data/municipios";
import { useOnlineStatus } from "@/hooks/use-online-status";
import {
  APP_VERSION,
  COMMIT,
  CORPUS_VERSION,
  getCapaFecha,
  getCapaVersion,
} from "@/lib/app-info";
import { formatDate } from "@/lib/format";
import { useTerritorioStore } from "@/store/territorio-store";

export function EstadoSistema() {
  const online = useOnlineStatus();
  const municipio = useTerritorioStore((state) => state.municipio);
  const territorio = findMunicipio(municipio);
  const capaFecha = getCapaFecha(municipio);
  const capaVersion = getCapaVersion(municipio);
  const [expanded, setExpanded] = useState(false);

  return (
    <footer
      aria-label="Estado del sistema"
      data-testid="estado-sistema"
      className="shrink-0 border-t border-line bg-white px-3 py-1.5 text-xs text-muted md:px-6"
    >
      {/* Vista móvil compacta (una línea + acordeón opcional para no tapar el mapa) */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <div className="flex min-w-0 items-center gap-2 truncate">
          <span className="font-bold text-foreground">v{APP_VERSION}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate font-semibold text-teal">{territorio.nombre}</span>
          <span
            role="status"
            aria-live="polite"
            data-testid="estado-sistema-conexion-mobile"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
              online ? "bg-teal-soft text-teal-dark" : "bg-amber-100 text-amber-950"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${online ? "bg-teal" : "bg-[#D97706]"}`}
              aria-hidden="true"
            />
            {online ? "En línea" : "Sin conexión"}
          </span>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="estado-sistema-detalles"
          onClick={() => setExpanded((prev) => !prev)}
          className="min-h-[32px] shrink-0 rounded-md border border-line bg-background px-2.5 text-[11px] font-semibold text-foreground hover:border-teal"
        >
          {expanded ? "Ocultar" : "Detalles"}
        </button>
      </div>

      {expanded ? (
        <div
          id="estado-sistema-detalles"
          className="mt-2 space-y-1 border-t border-line pt-2 text-[11px] md:hidden"
        >
          <p>
            <strong className="text-foreground">Versión:</strong> v{APP_VERSION} ({COMMIT}) ·{" "}
            <strong className="text-foreground">Corpus:</strong> {CORPUS_VERSION}
          </p>
          <p>
            <strong className="text-foreground">Capas ({territorio.nombre}):</strong>{" "}
            {formatDate(capaFecha)} ({capaVersion})
          </p>
          <p>
            <Link href="/acerca" className="font-semibold text-teal underline">
              Ver tabla de fuentes y licencias (/acerca)
            </Link>
          </p>
        </div>
      ) : null}

      {/* Vista escritorio */}
      <div className="hidden flex-wrap items-center justify-between gap-x-4 gap-y-1 md:flex">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-foreground">CIMA v{APP_VERSION}</strong>{" "}
            <span className="font-mono text-[11px]">({COMMIT})</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-foreground">Corpus:</strong> {CORPUS_VERSION}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-foreground">Territorio:</strong>{" "}
            <span className="font-semibold text-teal">{territorio.nombre}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-foreground">Datos capa:</strong> {formatDate(capaFecha)}{" "}
            <span className="text-[11px]">({capaVersion})</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/acerca" className="font-semibold text-teal hover:underline">
            Fuentes y versión
          </Link>
          <span
            role="status"
            aria-live="polite"
            data-testid="estado-sistema-conexion"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              online ? "bg-teal-soft text-teal-dark" : "bg-amber-100 text-amber-950"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${online ? "bg-teal" : "bg-[#D97706]"}`}
              aria-hidden="true"
            />
            {online ? "En línea" : "Sin conexión"}
          </span>
        </div>
      </div>
    </footer>
  );
}

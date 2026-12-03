"use client";

import { useEffect } from "react";
import { formatDate } from "@/lib/format";
import type { CoberturaNivel, MapLayerDefinition, SensibilidadNivel } from "@/types/map";

interface LayerMetadataPanelProps {
  layer: MapLayerDefinition;
  municipioNombre: string;
  cobertura: CoberturaNivel;
  featureName: string | null;
  detalle?: string | null;
  isDemo?: boolean;
  allowRestricted: boolean;
  onClose: () => void;
}

const SENSIBILIDAD_LABEL: Record<SensibilidadNivel, string> = {
  abierto: "Abierto",
  comunitario: "Comunitario",
  restringido: "Restringido (requiere rol)",
};

export function LayerMetadataPanel({
  layer,
  municipioNombre,
  cobertura,
  featureName,
  detalle,
  isDemo = false,
  allowRestricted,
  onClose,
}: LayerMetadataPanelProps) {
  const locked = layer.sensibilidad === "restringido" && !allowRestricted;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <aside
      className="absolute top-4 left-4 z-30 max-h-[calc(100%-2rem)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-4 shadow-lg"
      aria-label="Metadatos de la capa"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal">
            Metadatos · {municipioNombre}
          </p>
          <h2 className="mt-1 text-base font-semibold">{layer.label}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar metadatos"
          className="flex h-11 w-11 items-center justify-center rounded-md text-lg leading-none text-muted hover:bg-background hover:text-foreground"
        >
          ×
        </button>
      </div>

      {cobertura === "minimo" || isDemo ? (
        <div
          role="status"
          className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-950"
        >
          {cobertura === "minimo"
            ? "Datos de demostración: cobertura mínima"
            : "Datos de demostración"}
        </div>
      ) : null}

      {locked ? (
        <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
          Esta capa contiene saberes o sitios bioculturales protegidos por soberanía de datos comunitaria. Inicia sesión con un rol aprobado para consultarla.
        </div>
      ) : null}

      {featureName && !locked ? (
        <div className="mt-3 rounded-lg border border-line bg-background p-3 text-sm">
          <p className="font-semibold text-foreground">{featureName}</p>
          {detalle ? <p className="mt-1 text-xs leading-5 text-muted">{detalle}</p> : null}
        </div>
      ) : null}

      <dl className="mt-4 space-y-2.5 text-sm">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Fuente</dt>
          <dd className="mt-0.5 leading-5">
            {cobertura === "minimo"
              ? "Datos de demostración · Pendiente de cartografía oficial DANE/IGAC"
              : layer.fuente}
          </dd>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Fecha</dt>
            <dd className="mt-0.5 font-semibold">{formatDate(layer.fecha)}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Escala</dt>
            <dd className="mt-0.5 font-semibold">{layer.escala}</dd>
          </div>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Unidad / Clasificación</dt>
          <dd className="mt-0.5 text-xs text-foreground">
            {layer.unidad} · <span className="font-semibold">{SENSIBILIDAD_LABEL[layer.sensibilidad]}</span>
          </dd>
        </div>
        <div className="rounded-lg bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-950">
          <span className="font-semibold">Limitación: </span>
          {layer.limitaciones}
        </div>
      </dl>
    </aside>
  );
}

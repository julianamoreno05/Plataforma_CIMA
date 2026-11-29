"use client";

import { MAP_LAYERS } from "@/data/map-layers";
import { puede } from "@/lib/permisos";
import type { RolUsuario } from "@/types/auth";
import type { CoberturaNivel, LayerId } from "@/types/map";

interface LayerControlProps {
  visibility: Record<LayerId, boolean>;
  selectedLayerId: LayerId | null;
  availableLayers: Set<LayerId>;
  cobertura: CoberturaNivel;
  rol: RolUsuario;
  ambienteAutorizado: boolean;
  onToggle: (layerId: LayerId) => void;
  onSelect: (layerId: LayerId) => void;
}

export function LayerControl({
  visibility,
  selectedLayerId,
  availableLayers,
  cobertura,
  rol,
  ambienteAutorizado,
  onToggle,
  onSelect,
}: LayerControlProps) {
  // Solo se listan las capas autorizadas para el rol actual (las restringidas ni aparecen sin permiso)
  const layers = MAP_LAYERS.filter(
    (layer) =>
      availableLayers.has(layer.id) &&
      puede(rol, "ver", layer.sensibilidad, { ambienteAutorizado }),
  );

  return (
    <section aria-labelledby="layer-control-title">
      <h2
        id="layer-control-title"
        className="px-5 text-xs font-bold uppercase tracking-[1.5px] text-muted"
      >
        Capas territoriales
      </h2>
      <ul className="mt-3 space-y-1.5 px-3">
        {layers.map((layer) => {
          const visible = visibility[layer.id];
          const selected = selectedLayerId === layer.id;
          return (
            <li key={layer.id}>
              <div
                className={`flex items-center gap-2 rounded-md border-l-4 py-1 pr-2 pl-2 ${
                  selected ? "bg-teal-soft" : "hover:bg-background"
                }`}
                style={{ borderLeftColor: layer.color }}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={visible}
                  aria-label={`${visible ? "Apagar" : "Encender"} ${layer.label}`}
                  onClick={() => onToggle(layer.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 rounded-full transition-colors ${
                    visible ? "bg-teal" : "bg-[#c5d0cb]"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      visible ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(layer.id)}
                  aria-pressed={selected}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left"
                >
                  <span
                    aria-hidden
                    className={
                      layer.swatch === "point"
                        ? "h-3 w-3 shrink-0 rounded-full"
                        : "h-3 w-3 shrink-0 rounded-sm"
                    }
                    style={{ backgroundColor: layer.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{layer.label}</span>
                    {layer.sensibilidad === "restringido" ? (
                      <span className="block text-[11px] font-semibold text-purple-900">
                        Restringido · Datos de demostración
                      </span>
                    ) : cobertura === "minimo" ? (
                      <span className="block text-[11px] font-medium text-amber-900">
                        Datos de demostración
                      </span>
                    ) : null}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

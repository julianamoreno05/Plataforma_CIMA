"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayerControl } from "@/components/map/LayerControl";
import { MunicipioSelect } from "@/components/territory/MunicipioSelect";
import { findMunicipio } from "@/data/municipios";
import { PERIODOS } from "@/data/territorios";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import { useAuthStore } from "@/store/auth-store";
import { roleLabel, type RolUsuario } from "@/types/auth";
import type { LayerId, MunicipioId, PeriodoId } from "@/types/map";

interface MapSidebarProps {
  municipio: MunicipioId;
  periodo: PeriodoId;
  visibility: Record<LayerId, boolean>;
  selectedLayerId: LayerId | null;
  availableLayers: Set<LayerId>;
  rol: RolUsuario;
  ambienteAutorizado: boolean;
  onMunicipioChange: (municipio: MunicipioId) => void;
  onPeriodoChange: (periodo: PeriodoId) => void;
  onToggle: (layerId: LayerId) => void;
  onSelect: (layerId: LayerId) => void;
  onPrecacheZone?: () => void;
  precaching?: boolean;
  precacheProgress?: string | null;
  online?: boolean;
  onCloseMobile?: () => void;
}

const links = [
  { href: "/", label: "Inicio" },
  { href: "/mapa", label: "Mapa" },
  { href: "/notas", label: "Mis notas" },
  { href: "/glosario", label: "Glosario" },
  { href: "/archivos", label: "Archivos" },
  { href: "/acerca", label: "Acerca" },
];

export function MapSidebar({
  municipio,
  periodo,
  visibility,
  selectedLayerId,
  availableLayers,
  rol,
  ambienteAutorizado,
  onMunicipioChange,
  onPeriodoChange,
  onToggle,
  onSelect,
  onPrecacheZone,
  precaching = false,
  precacheProgress = null,
  online = true,
  onCloseMobile,
}: MapSidebarProps) {
  const pathname = usePathname();
  const hydrated = useAuthHydrated();
  const session = useAuthStore((state) => state.session);
  const showAdmin = hydrated && session?.role === "administrador";
  const territorio = findMunicipio(municipio);

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-r border-line bg-white">
      {/* Header + Selector de Municipio */}
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
            Magdalena Caldense
          </p>
          {onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar panel de capas"
              className="flex h-11 w-11 items-center justify-center rounded-md text-lg text-muted hover:bg-background md:hidden"
            >
              ×
            </button>
          ) : null}
        </div>
        <div className="mt-2">
          <MunicipioSelect
            id="selector-municipio-sidebar"
            label="Municipio activo"
            onChange={onMunicipioChange}
          />
        </div>
        <p className="mt-1.5 text-xs leading-4 text-muted">{territorio.subtitulo}</p>

        {territorio.cobertura === "minimo" ? (
          <p
            role="status"
            className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950"
          >
            Datos de demostración: cobertura mínima
          </p>
        ) : null}

        {/* Comparación temporal */}
        <label htmlFor="selector-periodo" className="mt-3 block text-xs font-semibold text-muted">
          Periodo / Comparación
        </label>
        <select
          id="selector-periodo"
          value={periodo}
          onChange={(e) => onPeriodoChange(e.target.value as PeriodoId)}
          className="mt-1 min-h-[44px] w-full rounded-[10px] border border-line bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-teal"
        >
          {PERIODOS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        {onPrecacheZone ? (
          <button
            type="button"
            disabled={!online || precaching}
            onClick={onPrecacheZone}
            title="Precarga teselas OSM (zoom 9 a 12) del municipio actual para uso sin conexión"
            className="mt-2.5 flex min-h-[40px] w-full items-center justify-center rounded-[10px] border border-teal/40 bg-teal-soft px-3 text-xs font-bold text-teal-dark hover:bg-teal/15 disabled:opacity-50"
          >
            {precaching ? `Precargando zona (${precacheProgress})…` : "Precargar esta zona"}
          </button>
        ) : null}
      </div>

      {/* Navigation */}
      <nav className="border-b border-line px-3 py-3" aria-label="Navegación del visor">
        <p className="px-2 text-xs font-bold uppercase tracking-[1.5px] text-muted">Navegación</p>
        <ul className="mt-1.5 grid grid-cols-2 gap-1">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-[10px] px-2.5 text-xs font-semibold no-underline ${
                    active ? "bg-teal-soft text-teal-dark" : "text-foreground hover:bg-background"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
          {showAdmin ? (
            <li>
              <Link
                href="/admin"
                className="flex min-h-[44px] items-center rounded-[10px] px-2.5 text-xs font-semibold text-foreground no-underline hover:bg-background"
              >
                Admin
              </Link>
            </li>
          ) : null}
        </ul>
      </nav>

      {/* User info */}
      {hydrated && session ? (
        <div className="border-b border-line px-5 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-soft text-sm font-bold text-teal">
              {session.nombre.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{session.nombre}</p>
              <p className="text-xs text-muted">{roleLabel(session.role)}</p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Layers */}
      <div className="flex-1 overflow-y-auto py-3">
        <LayerControl
          visibility={visibility}
          selectedLayerId={selectedLayerId}
          availableLayers={availableLayers}
          cobertura={territorio.cobertura}
          rol={rol}
          ambienteAutorizado={ambienteAutorizado}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      </div>

      <p className="border-t border-line px-5 py-3 text-xs leading-5 text-muted">
        Capas de {territorio.nombre}. Toca una capa para ver fuente, escala y limitaciones.
      </p>
    </aside>
  );
}

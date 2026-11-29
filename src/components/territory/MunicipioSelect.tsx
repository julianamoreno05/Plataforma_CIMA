"use client";

import { MUNICIPIOS } from "@/data/municipios";
import { useTerritorioStore } from "@/store/territorio-store";
import type { MunicipioId } from "@/types/map";

interface MunicipioSelectProps {
  id?: string;
  label?: string;
  compact?: boolean;
  onChange?: (municipio: MunicipioId) => void;
  className?: string;
}

export function MunicipioSelect({
  id = "municipio-select",
  label = "Municipio",
  compact = false,
  onChange,
  className = "",
}: MunicipioSelectProps) {
  const municipio = useTerritorioStore((state) => state.municipio);
  const setMunicipio = useTerritorioStore((state) => state.setMunicipio);

  function handleChange(next: MunicipioId) {
    setMunicipio(next);
    onChange?.(next);
  }

  return (
    <div className={compact ? `flex items-center gap-2 ${className}` : `w-full ${className}`}>
      <label
        htmlFor={id}
        className={
          compact
            ? "sr-only sm:not-sr-only sm:text-xs sm:font-semibold sm:text-muted"
            : "block text-xs font-semibold text-muted"
        }
      >
        {label}
      </label>
      <select
        id={id}
        value={municipio}
        onChange={(event) => handleChange(event.target.value as MunicipioId)}
        className={
          compact
            ? "min-h-[44px] rounded-[10px] border border-[#7B8794] bg-white px-3 text-sm font-bold text-foreground outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
            : "mt-1 min-h-[44px] w-full rounded-[10px] border border-[#7B8794] bg-white px-3 text-sm font-bold text-foreground outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
        }
      >
        {MUNICIPIOS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.nombre}
            {item.cobertura === "minimo" ? " (Demo)" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

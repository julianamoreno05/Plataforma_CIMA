"use client";

import { useId, useState } from "react";
import { segmentarConGlosario, type TerminoGlosario } from "@/lib/traductor";

interface GlossaryTextProps {
  text: string;
}

export function GlossaryText({ text }: GlossaryTextProps) {
  const segmentos = segmentarConGlosario(text);

  return (
    <>
      {segmentos.map((segmento, index) => {
        if (segmento.tipo === "texto") {
          return <span key={index}>{segmento.contenido}</span>;
        }
        return (
          <GlossaryTermPopover
            key={`${segmento.entrada.id}-${index}`}
            label={segmento.contenido}
            entrada={segmento.entrada}
          />
        );
      })}
    </>
  );
}

function GlossaryTermPopover({
  label,
  entrada,
}: {
  label: string;
  entrada: TerminoGlosario;
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="relative inline"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => setOpen((current) => !current)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        className="inline cursor-pointer rounded-sm border-b-2 border-dotted border-teal px-0.5 font-semibold text-teal-dark hover:bg-teal-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D97706]"
      >
        {label}
      </button>
      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute bottom-full left-0 z-50 mb-1.5 block w-64 max-w-[calc(100vw-3rem)] rounded-xl border border-teal/30 bg-white p-3 text-left text-xs leading-5 text-foreground shadow-lg"
        >
          <span className="block text-[11px] font-bold uppercase tracking-wide text-teal">
            {entrada.termino}
          </span>
          <span className="mt-1 block text-foreground">{entrada.definicion}</span>
          <span className="mt-1.5 block rounded-md bg-background px-2 py-1 text-[11px] text-muted">
            <strong className="text-foreground">Ejemplo: </strong>
            {entrada.ejemploTerritorial}
          </span>
        </span>
      ) : null}
    </span>
  );
}

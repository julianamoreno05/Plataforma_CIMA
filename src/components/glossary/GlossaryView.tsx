"use client";

import { useMemo, useRef, useState } from "react";
import {
  CATEGORIAS_GLOSARIO,
  GLOSARIO_CIMA,
  type CategoriaGlosario,
} from "@/lib/traductor";

function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function GlossaryView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoriaGlosario | "todas">("todas");
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return GLOSARIO_CIMA.filter((entry) => {
      if (category !== "todas" && entry.categoria !== category) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearch(
        [
          entry.termino,
          ...(entry.alias ?? []),
          entry.definicion,
          entry.ejemploTerritorial,
          ...entry.relacionados,
        ].join(" "),
      );
      return haystack.includes(q);
    });
  }, [query, category]);

  function handleSelectRelated(term: string) {
    setCategory("todas");
    setQuery(term);
    searchRef.current?.focus();
  }

  return (
    <main className="h-full overflow-y-auto bg-background px-4 py-6 sm:px-6 sm:py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <header>
          <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
            C3 · Traducción de conocimiento
          </p>
          <h1 className="mt-1.5 text-2xl font-bold sm:text-3xl">Glosario territorial</h1>
          <p className="mt-2 max-w-2xl text-base text-muted">
            {GLOSARIO_CIMA.length} términos técnicos explicados en lenguaje cotidiano del Magdalena Caldense, con ejemplos territoriales y términos relacionados.
          </p>
        </header>

        {/* Buscador y filtros accesibles por teclado */}
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[240px] flex-1">
              <label htmlFor="glossary-search" className="block text-xs font-semibold text-muted">
                Buscar término en el glosario
              </label>
              <input
                ref={searchRef}
                id="glossary-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && query) {
                    setQuery("");
                  }
                }}
                placeholder="Ej. NDVI, CHIRPS, IMERG, Sentinel-2, incertidumbre, ráster…"
                className="mt-1 min-h-[48px] w-full rounded-[10px] border border-[#7B8794] bg-white px-4 text-base text-foreground outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
              />
            </div>
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
                className="mt-5 min-h-[48px] rounded-[10px] border border-line bg-white px-4 text-sm font-semibold text-foreground hover:bg-teal-soft"
              >
                Limpiar
              </button>
            ) : null}
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filtrar términos por categoría"
          >
            <button
              type="button"
              aria-pressed={category === "todas"}
              onClick={() => setCategory("todas")}
              className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
                category === "todas"
                  ? "bg-teal text-white"
                  : "border border-line bg-white text-foreground hover:bg-teal-soft"
              }`}
            >
              Todas ({GLOSARIO_CIMA.length})
            </button>
            {(Object.keys(CATEGORIAS_GLOSARIO) as CategoriaGlosario[]).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={category === cat}
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
                  category === cat
                    ? "bg-teal text-white"
                    : "border border-line bg-white text-foreground hover:bg-teal-soft"
                }`}
              >
                {CATEGORIAS_GLOSARIO[cat]}
              </button>
            ))}
          </div>

          <p role="status" aria-live="polite" className="text-xs font-medium text-muted">
            Mostrando {filtered.length} de {GLOSARIO_CIMA.length} términos
            {query ? ` para «${query}»` : ""}.
          </p>
        </div>

        {/* Tarjetas del glosario */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              id={`termino-${entry.id}`}
              className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 sm:p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-teal-soft px-3 py-1 text-xs font-bold text-teal-dark">
                    {CATEGORIAS_GLOSARIO[entry.categoria]}
                  </span>
                </div>
                <h2 className="mt-3 text-xl font-bold text-foreground">{entry.termino}</h2>
                <p className="mt-2 text-sm leading-6 text-foreground">{entry.definicion}</p>
                <div className="mt-3 rounded-xl bg-background p-3 text-xs leading-5 text-muted">
                  <span className="font-bold text-foreground">Ejemplo territorial: </span>
                  {entry.ejemploTerritorial}
                </div>
              </div>

              <div className="mt-4 border-t border-line pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  Términos relacionados
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {entry.relacionados.map((rel) => (
                    <button
                      key={rel}
                      type="button"
                      onClick={() => handleSelectRelated(rel)}
                      className="min-h-[36px] rounded-full border border-line bg-background px-3 py-1 text-xs font-semibold text-teal-dark hover:border-teal hover:bg-teal-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D97706]"
                    >
                      {rel}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
            No encontramos términos que coincidan con «{query}». Presiona Escape o Limpiar para ver todo el glosario.
          </p>
        ) : null}
      </div>
    </main>
  );
}

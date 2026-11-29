"use client";

import { useMemo, useState } from "react";
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  type GlossaryCategory,
} from "@/data/glossary";

export function GlossaryView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GlossaryCategory | "todas">("todas");

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (category !== "todas" && entry.categoria !== category) {
        return false;
      }
      if (!q) return true;
      return (
        entry.termino.toLocaleLowerCase("es").includes(q) ||
        entry.definicionCotidiana.toLocaleLowerCase("es").includes(q) ||
        entry.ejemploTerritorial.toLocaleLowerCase("es").includes(q)
      );
    });
  }, [query, category]);

  return (
    <main className="h-full overflow-y-auto bg-background px-6 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <header>
          <p className="text-xs font-bold uppercase tracking-[2px] text-teal">
            C3 · Traducción de conocimiento
          </p>
          <h1 className="mt-1.5 text-3xl font-bold">Glosario territorial</h1>
          <p className="mt-2 max-w-2xl text-base text-muted">
            Explicación de índices satelitales, alertas climáticas y reglas comunitarias en lenguaje cotidiano del Magdalena Caldense.
          </p>
        </header>

        {/* Search & Filter */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="glossary-search" className="sr-only">
              Buscar término
            </label>
            <input
              id="glossary-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar término (ej. NDVI, sequía, cacao, semillas…)"
              className="min-h-[48px] w-full rounded-[10px] border border-[#7B8794] bg-white px-4 text-base outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
            <button
              type="button"
              onClick={() => setCategory("todas")}
              className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
                category === "todas"
                  ? "bg-teal text-white"
                  : "border border-line bg-white text-foreground hover:bg-teal-soft"
              }`}
            >
              Todas
            </button>
            {(Object.keys(GLOSSARY_CATEGORIES) as GlossaryCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] rounded-[10px] px-4 text-sm font-semibold ${
                  category === cat
                    ? "bg-teal text-white"
                    : "border border-line bg-white text-foreground hover:bg-teal-soft"
                }`}
              >
                {GLOSSARY_CATEGORIES[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="flex flex-col justify-between rounded-2xl border border-line bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-teal-soft px-3 py-1 text-xs font-bold text-teal-dark">
                    {GLOSSARY_CATEGORIES[entry.categoria]}
                  </span>
                  <span className="text-xs text-muted">{entry.relacionado}</span>
                </div>
                <h2 className="mt-3 text-xl font-bold">{entry.termino}</h2>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {entry.definicionCotidiana}
                </p>
                <div className="mt-3 rounded-xl bg-background p-3 text-xs leading-5 text-muted">
                  <span className="font-bold text-foreground">Ejemplo en territorio: </span>
                  {entry.ejemploTerritorial}
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-5 text-amber-950">
                <span className="font-bold">Precaución (qué NO significa): </span>
                {entry.noSignifica}
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
            No encontramos términos que coincidan con «{query}».
          </p>
        ) : null}
      </div>
    </main>
  );
}

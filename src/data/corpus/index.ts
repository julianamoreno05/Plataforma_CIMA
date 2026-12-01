import { buildLayerCorpusFragments } from "@/data/corpus/capas-corpus";
import {
  PROPUESTA_CIMA_FRAGMENTS,
  type CorpusFragment,
  type CorpusNivel,
} from "@/data/corpus/propuesta-cima";

export type { CorpusFragment, CorpusNivel };

export const CORPUS_VERSION = "corpus-2026-11-30";

export const CORPUS: readonly CorpusFragment[] = [
  ...PROPUESTA_CIMA_FRAGMENTS,
  ...buildLayerCorpusFragments(),
];

export const CORPUS_BY_ID: ReadonlyMap<string, CorpusFragment> = new Map(
  CORPUS.map((fragment) => [fragment.id, fragment]),
);

export function getCorpusFragmentById(id: string): CorpusFragment | undefined {
  return CORPUS_BY_ID.get(id);
}

export function existsInCorpus(id: string): boolean {
  return CORPUS_BY_ID.has(id);
}

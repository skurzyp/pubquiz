"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Category, Revision } from "@/lib/types";

/** Changes the host has asked for but not yet sent. Kept per quiz so a reload loses nothing. */
export interface Asks {
  overall: string;
  categories: Record<string, { action: "replace" | "revise"; note: string }>;
  questions: Record<string, { action: "replace" | "adjust"; note: string }>;
}
export type CategoryAsk = Asks["categories"][string];
export type QuestionAsk = Asks["questions"][string];

const EMPTY: Asks = { overall: "", categories: {}, questions: {} };

/** Feedback means nothing without a note; a swap or a new subject stands on its own. */
export const needsNote = (ask: CategoryAsk | QuestionAsk) => ask.action !== "replace" && !ask.note.trim();

/** Drops asks about things that are gone, or that a new subject would throw away anyway. */
function prune(asks: Asks, categories: Category[]): Asks {
  const liveCategories = new Set(categories.map((c) => c.id));
  const liveQuestions = new Set(
    categories.filter((c) => asks.categories[c.id]?.action !== "replace").flatMap((c) => c.questions.map((q) => q.id)),
  );
  const keep = <T,>(record: Record<string, T>, live: Set<string>) => Object.fromEntries(Object.entries(record).filter(([id]) => live.has(id)));
  return { overall: asks.overall, categories: keep(asks.categories, liveCategories), questions: keep(asks.questions, liveQuestions) };
}

export function useAsks(quizId: string, categories: Category[]) {
  const key = `pubquiz:asks:${quizId}`;
  const [stored, setStored] = useState<Asks>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setStored({ ...EMPTY, ...JSON.parse(localStorage.getItem(key) ?? "{}") });
    } catch {
      // A damaged or unavailable draft is not worth blocking the review for.
    }
    setLoaded(true);
  }, [key]);

  const asks = useMemo(() => prune(stored, categories), [stored, categories]);
  const revision: Revision = useMemo(
    () => ({
      overall: asks.overall.trim(),
      categories: Object.entries(asks.categories).map(([categoryId, ask]) => ({ categoryId, ...ask })),
      questions: categories.flatMap((c) =>
        c.questions.filter((q) => asks.questions[q.id]).map((q) => ({ categoryId: c.id, questionId: q.id, ...asks.questions[q.id] })),
      ),
    }),
    [asks, categories],
  );
  const count = revision.categories.length + revision.questions.length + (revision.overall ? 1 : 0);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (count || asks.overall) localStorage.setItem(key, JSON.stringify(asks));
      else localStorage.removeItem(key);
    } catch {}
  }, [loaded, key, asks, count]);

  const update = useCallback(
    (change: (asks: Asks) => Asks) => setStored((s) => prune(change(s), categories)),
    [categories],
  );

  return {
    asks,
    revision,
    count,
    incomplete: [...Object.values(asks.categories), ...Object.values(asks.questions)].some(needsNote),
    setOverall: (overall: string) => update((a) => ({ ...a, overall })),
    setCategory: (id: string, ask: CategoryAsk | null) => update((a) => ({ ...a, categories: withEntry(a.categories, id, ask) })),
    setQuestion: (id: string, ask: QuestionAsk | null) => update((a) => ({ ...a, questions: withEntry(a.questions, id, ask) })),
    clear: () => {
      setStored(EMPTY);
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  };
}
export type AskControls = ReturnType<typeof useAsks>;

function withEntry<T>(record: Record<string, T>, id: string, value: T | null): Record<string, T> {
  const next = { ...record };
  if (value) next[id] = value;
  else delete next[id];
  return next;
}

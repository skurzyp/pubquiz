"use client";

import { useLayoutEffect, useRef } from "react";
import { play, unfold } from "@/components/motion/motion";
import type { Category } from "@/lib/types";
import type { AskControls } from "./asks";
import type { compare } from "./changes";
import { useStrings } from "./Language";
import styles from "./review.module.css";

/** A heading's text that folds what is under it. `controls` is the id of that part. */
export function FoldButton({ folded, onFold, controls, lang, children }: { folded: boolean; onFold: (folded: boolean) => void; controls: string; lang?: string; children: string }) {
  const wasFolded = useRef(folded);
  // Here rather than at the parts themselves, because unfolding also comes from links and requests.
  useLayoutEffect(() => {
    const opened = wasFolded.current && !folded;
    wasFolded.current = folded;
    if (opened) return play(document.getElementById(controls), unfold);
  }, [folded, controls]);
  return (
    <button type="button" className={styles.fold} aria-expanded={!folded} aria-controls={controls} onClick={() => onFold(!folded)}>
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" /></svg>
      <span lang={lang}>{children}</span>
    </button>
  );
}

/** What a folded part holds, so that nothing needing attention is out of sight. */
export function FoldedSummary({ categories, asks, changes }: { categories: Category[]; asks: AskControls; changes: ReturnType<typeof compare> }) {
  const t = useStrings();
  const questions = categories.flatMap((c) => c.questions);
  const requested =
    categories.filter((c) => asks.asks.categories[c.id]).length +
    categories
      .filter((c) => asks.asks.categories[c.id]?.action !== "replace")
      .flatMap((c) => c.questions)
      .filter((q) => asks.asks.questions[q.id]).length;
  const changed = categories.some((c) => changes.category(c)) || questions.some((q) => changes.question(q));
  const noClip = categories.some((c) => c.kind !== "text" && c.questions.some((q) => !q.media));
  return (
    <p className={styles.summary}>
      <span>{t.questions(questions.length)}</span>
      {changed && <span className={styles.badge}>{t.changed}</span>}
      {noClip && <span className={styles.badge}>{t.question.noClip}</span>}
      {requested > 0 && <span className={styles.badge}>{t.review.requested(requested)}</span>}
    </p>
  );
}

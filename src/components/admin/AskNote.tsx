"use client";

import { needsNote, type CategoryAsk, type QuestionAsk } from "./asks";
import { Field } from "./Field";
import { useStrings } from "./Language";
import styles from "./review.module.css";
import ui from "./ui.module.css";

/** A marked request: what was asked, its note, and a way to take it back. */
export function AskNote<A extends CategoryAsk | QuestionAsk>({ about, ask, onChange }: {
  about: "category" | "question";
  ask: A;
  onChange: (ask: A | null) => void;
}) {
  const t = useStrings().ask;
  const swap = ask.action === "replace";
  const title = about === "category" ? (swap ? t.newSubject : t.categoryFeedback) : swap ? t.swap : t.questionFeedback;
  return (
    <div className={styles.ask}>
      <div className={styles.askHead}>
        <strong>{title}</strong>
        <button type="button" className={ui.quiet} onClick={() => onChange(null)}>{t.remove}</button>
      </div>
      <Field
        label={swap ? t.optionalNote : t.whatToChange}
        multiline
        rows={2}
        maxLength={1000}
        autoFocus={!ask.note}
        value={ask.note}
        onValue={(note) => onChange({ ...ask, note })}
        error={needsNote(ask) ? t.needed : undefined}
      />
    </div>
  );
}

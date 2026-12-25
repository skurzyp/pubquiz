"use client";

import { needsNote, type CategoryAsk, type QuestionAsk } from "./asks";
import { Field } from "./Field";
import styles from "./review.module.css";
import ui from "./ui.module.css";

const WORDS = {
  replace: { category: "New subject requested", question: "Swap requested", label: "Note, if you like" },
  revise: { category: "Feedback for this category", question: "", label: "What should change?" },
  adjust: { category: "", question: "Feedback for this question", label: "What should change?" },
} as const;

/** A marked request: what was asked, its note, and a way to take it back. */
export function AskNote<A extends CategoryAsk | QuestionAsk>({ about, ask, onChange }: {
  about: "category" | "question";
  ask: A;
  onChange: (ask: A | null) => void;
}) {
  const words = WORDS[ask.action];
  return (
    <div className={styles.ask}>
      <div className={styles.askHead}>
        <strong>{words[about]}</strong>
        <button type="button" className={ui.quiet} onClick={() => onChange(null)}>Remove request</button>
      </div>
      <Field
        label={words.label}
        multiline
        rows={2}
        maxLength={1000}
        autoFocus={!ask.note}
        value={ask.note}
        onValue={(note) => onChange({ ...ask, note })}
        error={needsNote(ask) ? "Needed before you can send." : undefined}
      />
    </div>
  );
}

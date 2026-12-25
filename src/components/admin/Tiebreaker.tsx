"use client";

import { useState } from "react";
import type { Tiebreaker as Value } from "@/lib/types";
import type { Change } from "./changes";
import { InlineForm } from "./InlineForm";
import type { Save } from "./QuizScreen";
import styles from "./review.module.css";
import ui from "./ui.module.css";

export function Tiebreaker({ tiebreaker, lang, save, change }: { tiebreaker: Value; lang: string; save: Save; change: Change }) {
  const [editing, setEditing] = useState(false);
  return (
    <section className={`${ui.sheet} ${styles.tiebreaker} ${change ? styles.changed : ""}`}>
      <h2>Tiebreaker</h2>
      <p className={ui.muted}>Only if teams are level. The closest number wins.</p>
      {change && <span className={styles.badge}>Changed</span>}
      {editing ? (
        <InlineForm
          fields={[
            { key: "prompt", label: "Question", required: true, multiline: true },
            { key: "answer", label: "Answer", required: true },
            { key: "funFact", label: "Fun fact to read out", multiline: true },
          ]}
          initial={{ ...tiebreaker }}
          lang={lang}
          onSave={(values) => save(() => ({ tiebreaker: values }))}
          onClose={() => setEditing(false)}
        />
      ) : (
        <>
          <p className={styles.prompt} lang={lang}>{tiebreaker.prompt}</p>
          <p><span className={ui.muted}>Answer:</span> <strong lang={lang}>{tiebreaker.answer}</strong></p>
          {tiebreaker.funFact && <p className={ui.muted} lang={lang}>{tiebreaker.funFact}</p>}
          <div><button type="button" className={ui.quiet} onClick={() => setEditing(true)}>Edit tiebreaker</button></div>
        </>
      )}
    </section>
  );
}

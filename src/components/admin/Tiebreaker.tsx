"use client";

import { useState } from "react";
import type { Tiebreaker as Value } from "@/lib/types";
import type { Change } from "./changes";
import { InlineForm } from "./InlineForm";
import { useStrings } from "./Language";
import type { Save } from "./QuizScreen";
import styles from "./review.module.css";
import ui from "./ui.module.css";

export function Tiebreaker({ tiebreaker, lang, save, change }: { tiebreaker: Value; lang: string; save: Save; change: Change }) {
  const t = useStrings();
  const [editing, setEditing] = useState(false);
  return (
    <section className={`${ui.sheet} ${styles.tiebreaker} ${change ? styles.changed : ""}`}>
      <h2>{t.tiebreaker.title}</h2>
      <p className={ui.muted}>{t.tiebreaker.rule}</p>
      {change && <span className={styles.badge}>{t.changed}</span>}
      {editing ? (
        <InlineForm
          fields={[
            { key: "prompt", label: t.question.prompt, required: true, multiline: true },
            { key: "answer", label: t.question.answer, required: true },
            { key: "funFact", label: t.question.funFact, multiline: true },
          ]}
          initial={{ ...tiebreaker }}
          lang={lang}
          onSave={(values) => save(() => ({ tiebreaker: values }))}
          onClose={() => setEditing(false)}
        />
      ) : (
        <>
          <p className={styles.prompt} lang={lang}>{tiebreaker.prompt}</p>
          <p><span className={ui.muted}>{t.question.answer}:</span> <strong lang={lang}>{tiebreaker.answer}</strong></p>
          {tiebreaker.funFact && <p className={ui.muted} lang={lang}>{tiebreaker.funFact}</p>}
          <div><button type="button" className={ui.quiet} onClick={() => setEditing(true)}>{t.tiebreaker.edit}</button></div>
        </>
      )}
    </section>
  );
}

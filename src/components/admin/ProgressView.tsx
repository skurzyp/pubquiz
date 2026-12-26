"use client";

import { useEffect, useState } from "react";
import type { Quiz } from "@/lib/types";
import { useHosted } from "./Hosted";
import { useStrings } from "./Language";
import { Pint } from "./Pint";
import styles from "./progress.module.css";
import ui from "./ui.module.css";

export function ProgressView({ quiz, busy, error, onStop }: { quiz: Quiz; busy: boolean; error: string | null; onStop: () => void }) {
  const strings = useStrings();
  const t = strings.progress;
  const hosted = useHosted();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const started = quiz.progress?.startedAt;
  const seconds = now && started ? Math.max(0, Math.floor((now - Date.parse(started)) / 1000)) : null;

  const steps = quiz.progress?.steps ?? [];
  // Never quite empty, so that the glass is seen to be filling.
  const poured = steps.length > 0 ? 0.08 + 0.92 * (steps.filter((s) => s.state === "done").length / steps.length) : 0.08;

  return (
    <section className={styles.progress}>
      <Pint full={poured} pour bubbles={14} className={styles.pint} />
      <div className={styles.words}>
        <div>
          <h1>{quiz.pass > 0 ? t.revising : t.writing}</h1>
          <p lang={quiz.setup.language} className={styles.title}>{quiz.setup.title}</p>
        </div>
        <div className={styles.now}>
          <p role="status"><strong>{quiz.progress ? strings.message(quiz.progress.message) : t.starting}</strong></p>
          {seconds !== null && <p className={styles.elapsed}>{t.elapsed(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`)}</p>}
        </div>
        {quiz.progress && quiz.progress.steps.length > 0 && (
          <ul className={styles.steps}>
            {quiz.progress.steps.map((step) => (
              <li key={step.id} className={styles[step.state.replace("-", "")]}>
                <span>{step.label}</span>
                <span className={styles.state}>{t.states[step.state]}</span>
              </li>
            ))}
          </ul>
        )}
        <p>{t.patience}</p>
        {error && <p className={ui.error} role="alert">{strings.message(error)}</p>}
        {!hosted && (
          <div>
            <button type="button" className={ui.button} disabled={busy} onClick={onStop}>{t.stop}</button>
          </div>
        )}
      </div>
    </section>
  );
}

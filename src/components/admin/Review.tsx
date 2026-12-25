"use client";

import Link from "next/link";
import { useState } from "react";
import { roundsOf } from "@/lib/deck";
import { CATEGORIES_PER_ROUND, type Quiz } from "@/lib/types";
import { api } from "./api";
import { useAsks } from "./asks";
import { CategorySection } from "./CategorySection";
import { compare } from "./changes";
import { ConfirmButton } from "./ConfirmButton";
import { Field } from "./Field";
import { InlineForm } from "./InlineForm";
import type { Save } from "./QuizScreen";
import { Tiebreaker } from "./Tiebreaker";
import { useAction } from "./useAction";
import styles from "./review.module.css";
import ui from "./ui.module.css";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function Review({ quiz, save, act, busy, error }: {
  quiz: Quiz;
  save: Save;
  act: (work: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
  error: string | null;
}) {
  const asks = useAsks(quiz.id, quiz.categories);
  const changes = compare(quiz.previous);
  const [renaming, setRenaming] = useState(false);
  const action = useAction();
  const url = `/api/quizzes/${quiz.id}`;
  const lang = quiz.setup.language;
  const ready = quiz.status === "ready";

  const questions = quiz.categories.flatMap((c) => c.questions);
  const missingClips = quiz.categories.filter((c) => c.kind !== "text").flatMap((c) => c.questions.filter((q) => !q.media));
  const changedCategories = quiz.categories.filter((c) => changes.category(c)).length;
  const changedQuestions = questions.filter((q) => changes.question(q)).length;

  const send = () =>
    act(async () => {
      await api(`${url}/revise`, "POST", asks.revision);
      asks.clear();
    });

  return (
    <>
      <header className={styles.header}>
        {renaming ? (
          <InlineForm
            fields={[{ key: "title", label: "Quiz title", required: true, maxLength: 80 }]}
            initial={{ title: quiz.setup.title }}
            lang={lang}
            onSave={({ title }) => save(() => ({ title }))}
            onClose={() => setRenaming(false)}
          />
        ) : (
          <div className={ui.row}>
            <h1 lang={lang}>{quiz.setup.title}</h1>
            <button type="button" className={ui.quiet} onClick={() => setRenaming(true)}>Rename</button>
          </div>
        )}
        <p className={ui.muted}>
          {ready ? "Ready to play. " : "Read it through before anyone else does. "}
          {count(quiz.categories.length, "category", "categories")}, {count(questions.length, "question")}.
        </p>
        <div className={ui.row}>
          {ready ? (
            <>
              <Link className={ui.primary} href={`/quiz/${quiz.id}/play`}>Play</Link>
              <Link className={ui.primary} href={`/quiz/${quiz.id}/cards`}>Print answer cards</Link>
              <button type="button" className={ui.quiet} disabled={action.pending} onClick={() => action.run(() => save(() => ({ status: "review" })))}>
                Back to review
              </button>
            </>
          ) : (
            <>
              <button type="button" className={ui.primary} disabled={action.pending} onClick={() => action.run(() => save(() => ({ status: "ready" })))}>
                Mark as ready
              </button>
              <Link className={ui.button} href={`/quiz/${quiz.id}/play`}>Preview slides</Link>
              <Link className={ui.button} href={`/quiz/${quiz.id}/cards`}>Preview answer cards</Link>
            </>
          )}
        </div>
        {action.error && <p className={ui.error} role="alert">{action.error}</p>}
      </header>

      <div className={styles.notices}>
        {error && <p className={ui.error} role="alert">{error}</p>}
        {quiz.error && <p className={ui.error} role="alert">The last changes didn’t go through, so this is the earlier version. {quiz.error}</p>}
        {missingClips.length > 0 && (
          <p className={ui.warning}>
            {count(missingClips.length, "music or film question has", "music or film questions have")} no clip.
            {ready ? " Teams will have nothing to hear or see there. " : " Add a clip before you play, or swap the question. "}
            <a href={`#q-${missingClips[0].id}`}>Show the first one</a>
          </p>
        )}
        {quiz.pass > 1 && quiz.previous && (
          <div className={`${ui.notice} ${styles.pass}`}>
            <p>
              <strong>Round {quiz.pass} with the agent.</strong>{" "}
              {changedCategories || changedQuestions
                ? `Changed or new: ${count(changedCategories, "category", "categories")} and ${count(changedQuestions, "question")}. They are marked below.`
                : "Nothing differs from the version before."}
            </p>
            <ConfirmButton
              label="Undo last pass"
              className={ui.button}
              question="Go back? Edits made since then are lost too."
              confirm="Undo pass"
              disabled={busy}
              onConfirm={() => act(() => api(`${url}/undo`, "POST"))}
            />
          </div>
        )}
      </div>

      {roundsOf(quiz.categories).map((round, r) => (
        <section key={r} className={styles.round} aria-label={`Round ${r + 1}`}>
          <h2>Round {r + 1}</h2>
          {round.map((category, i) => (
            <CategorySection
              key={category.id}
              category={category}
              index={r * CATEGORIES_PER_ROUND + i}
              total={quiz.categories.length}
              lang={lang}
              save={save}
              asks={asks}
              changes={changes}
            />
          ))}
        </section>
      ))}

      {quiz.tiebreaker && <Tiebreaker tiebreaker={quiz.tiebreaker} lang={lang} save={save} change={changes.tiebreaker(quiz.tiebreaker)} />}

      <section className={`${ui.sheet} ${styles.overall}`}>
        <h2>About the whole quiz</h2>
        <Field
          label="Feedback for the agent"
          hint="Goes with your other requests when you send them."
          multiline
          rows={3}
          maxLength={2000}
          value={asks.asks.overall}
          onValue={asks.setOverall}
          placeholder="Less history, and make the last round a bit easier."
        />
      </section>

      {asks.count > 0 && (
        <div className={styles.bar} role="region" aria-label="Requested changes">
          <p>
            <strong>{count(asks.count, "change")} requested</strong>
            {asks.incomplete && <span>Write a note for each piece of feedback before sending.</span>}
          </p>
          <button type="button" className={ui.primary} disabled={busy || asks.incomplete} onClick={send}>
            {busy ? "Sending…" : "Send to the agent"}
          </button>
          {error && <p className={ui.fieldError} role="alert">{error}</p>}
        </div>
      )}
    </>
  );
}

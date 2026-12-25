"use client";

import Link from "next/link";
import { useState } from "react";
import { flushSync } from "react-dom";
import { printUp } from "@/components/motion/motion";
import { ScoresLink } from "@/components/ScoresLink";
import { roundsOf } from "@/lib/deck";
import { CATEGORIES_PER_ROUND, type Quiz } from "@/lib/types";
import { api } from "./api";
import { useAsks } from "./asks";
import { CategorySection } from "./CategorySection";
import { compare } from "./changes";
import { ConfirmButton } from "./ConfirmButton";
import { Field } from "./Field";
import { FoldButton, FoldedSummary } from "./Fold";
import { useHosted } from "./Hosted";
import { InlineForm } from "./InlineForm";
import { useStrings } from "./Language";
import type { Save } from "./QuizScreen";
import { ReviewNav } from "./ReviewNav";
import { Tiebreaker } from "./Tiebreaker";
import { useAction } from "./useAction";
import styles from "./review.module.css";
import ui from "./ui.module.css";

export function Review({ quiz, save, act, busy, error }: {
  quiz: Quiz;
  save: Save;
  act: (work: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
  error: string | null;
}) {
  const strings = useStrings();
  const t = strings.review;
  const hosted = useHosted();
  const asks = useAsks(quiz.id, quiz.categories);
  const changes = compare(quiz.previous);
  const [renaming, setRenaming] = useState(false);
  /** Ids of folded categories, and "round-0" and so on for rounds. */
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const action = useAction();
  const url = `/api/quizzes/${quiz.id}`;
  const lang = quiz.setup.language;
  const ready = quiz.status === "ready";

  const questions = quiz.categories.flatMap((c) => c.questions);
  const missingClips = quiz.categories.filter((c) => c.kind !== "text").flatMap((c) => c.questions.filter((q) => !q.media));
  const changedCategories = quiz.categories.filter((c) => changes.category(c)).length;
  const changedQuestions = questions.filter((q) => changes.question(q)).length;

  const fold = (id: string) => (on: boolean) =>
    setFolded((ids) => {
      const next = new Set(ids);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  /** Unfolds a category before the browser follows a link into it, which it can't do while it is hidden. */
  const reveal = (categoryId: string) => {
    const round = Math.floor(quiz.categories.findIndex((c) => c.id === categoryId) / CATEGORIES_PER_ROUND);
    flushSync(() => {
      fold(categoryId)(false);
      fold(`round-${round}`)(false);
    });
  };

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
            fields={[{ key: "title", label: t.title, required: true, maxLength: 80 }]}
            initial={{ title: quiz.setup.title }}
            lang={lang}
            onSave={({ title }) => save(() => ({ title }))}
            onClose={() => setRenaming(false)}
          />
        ) : (
          <div className={ui.row}>
            <h1 lang={lang}>{quiz.setup.title}</h1>
            <button type="button" className={ui.quiet} onClick={() => setRenaming(true)}>{t.rename}</button>
          </div>
        )}
        <p className={ui.muted}>
          {ready ? t.ready : t.unread} {strings.categories(quiz.categories.length)}, {strings.questions(questions.length)}.
        </p>
        <div className={ui.row}>
          {ready ? (
            <>
              <Link className={ui.button} href={`/quiz/${quiz.id}/cards`}>{t.print}</Link>
              <ScoresLink quizId={quiz.id} className={ui.button}>{strings.scores.open}</ScoresLink>
              <button type="button" className={ui.quiet} disabled={action.pending} onClick={() => action.run(() => save(() => ({ status: "review" })))}>
                {t.backToReview}
              </button>
            </>
          ) : (
            <>
              <Link className={ui.button} href={`/quiz/${quiz.id}/play`}>{t.previewSlides}</Link>
              <Link className={ui.button} href={`/quiz/${quiz.id}/cards`}>{t.previewCards}</Link>
            </>
          )}
        </div>
      </header>

      <ReviewNav categories={quiz.categories} lang={lang} onGo={reveal}>
        {ready ? (
          <Link className={ui.primary} href={`/quiz/${quiz.id}/play`}>{strings.play}</Link>
        ) : (
          <button type="button" className={ui.primary} disabled={action.pending} onClick={() => action.run(() => save(() => ({ status: "ready" })))}>
            {t.markReady}
          </button>
        )}
        {action.error && <p className={ui.fieldError} role="alert">{strings.message(action.error)}</p>}
      </ReviewNav>

      <div className={styles.notices}>
        {error && <p className={ui.error} role="alert">{strings.message(error)}</p>}
        {quiz.error && <p className={ui.error} role="alert">{t.reverted(strings.message(quiz.error))}</p>}
        {missingClips.length > 0 && (
          <p className={ui.warning}>
            {t.missingClips(missingClips.length)} {ready ? t.missingWhenReady : t.missingInReview}{" "}
            <a href={`#q-${missingClips[0].id}`} onClick={() => reveal(quiz.categories.find((c) => c.questions.includes(missingClips[0]))!.id)}>{t.showFirst}</a>
          </p>
        )}
        {quiz.pass > 1 && quiz.previous && (
          <div className={`${ui.notice} ${styles.pass}`}>
            <p>
              <strong>{t.pass(quiz.pass)}</strong>{" "}
              {changedCategories || changedQuestions ? t.differs(changedCategories, changedQuestions) : t.same}
            </p>
            <ConfirmButton
              label={t.undo}
              className={ui.button}
              question={t.undoQuestion}
              confirm={t.undoConfirm}
              disabled={busy}
              onConfirm={() => act(() => api(`${url}/undo`, "POST"))}
            />
          </div>
        )}
      </div>

      {roundsOf(quiz.categories).map((round, r) => {
        const id = `round-${r}`;
        const isFolded = folded.has(id);
        return (
          <section key={r} className={styles.round} aria-label={strings.round(r + 1)}>
            <h2><FoldButton folded={isFolded} onFold={fold(id)} controls={id}>{strings.round(r + 1)}</FoldButton></h2>
            {isFolded && (
              <div className={styles.foldedRound}>
                <p lang={lang}>{round.map((c) => c.title).join(", ")}</p>
                <FoldedSummary categories={round} asks={asks} changes={changes} />
              </div>
            )}
            <div id={id} className={styles.roundBody} hidden={isFolded}>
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
                  folded={folded.has(category.id)}
                  onFold={fold(category.id)}
                />
              ))}
            </div>
          </section>
        );
      })}

      {quiz.tiebreaker && <Tiebreaker tiebreaker={quiz.tiebreaker} lang={lang} save={save} change={changes.tiebreaker(quiz.tiebreaker)} />}

      {!hosted && (
        <section className={`${ui.sheet} ${styles.overall}`}>
          <h2>{t.overall}</h2>
          <Field
            label={t.overallLabel}
            hint={t.overallHint}
            multiline
            rows={3}
            maxLength={2000}
            value={asks.asks.overall}
            onValue={asks.setOverall}
            placeholder={t.overallExample}
          />
        </section>
      )}

      {asks.count > 0 && (
        <div ref={printUp} className={styles.bar} role="region" aria-label={t.requests}>
          <p>
            <strong>{t.requested(asks.count)}</strong>
            {asks.incomplete && <span>{t.needNotes}</span>}
          </p>
          <button type="button" className={ui.primary} disabled={busy || asks.incomplete} onClick={send}>
            {busy ? strings.sending : t.send}
          </button>
          {error && <p className={ui.fieldError} role="alert">{strings.message(error)}</p>}
        </div>
      )}
    </>
  );
}

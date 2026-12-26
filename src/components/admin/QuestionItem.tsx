"use client";

import { useState } from "react";
import type { CategoryKind, Media, Question } from "@/lib/types";
import { AskNote } from "./AskNote";
import type { QuestionAsk } from "./asks";
import { inCategory } from "./CategorySection";
import type { Change } from "./changes";
import { ClipEditor, ClipPlayer } from "./Clip";
import { ConfirmButton } from "./ConfirmButton";
import { InlineForm } from "./InlineForm";
import { useStrings } from "./Language";
import { Menu } from "./Menu";
import type { Save } from "./QuizScreen";
import { useAction } from "./useAction";
import menu from "./Menu.module.css";
import styles from "./review.module.css";
import ui from "./ui.module.css";

export function QuestionItem({ question, number, categoryId, kind, lang, save, ask, onAsk, change }: {
  question: Question;
  number: number;
  categoryId: string;
  kind: CategoryKind;
  lang: string;
  save: Save;
  ask: QuestionAsk | undefined;
  /** Null while the whole category is being replaced, and where the agent can't work. */
  onAsk: ((ask: QuestionAsk | null) => void) | null;
  change: Change;
}) {
  const t = useStrings();
  const [editing, setEditing] = useState<{ media: Media | null } | null>(null);
  const action = useAction();
  const noClip = kind !== "text" && !question.media;
  const toggle = (next: QuestionAsk["action"]) => onAsk?.(ask?.action === next ? null : { action: next, note: ask?.note ?? "" });
  const edit = () => setEditing({ media: question.media });

  return (
    <li id={`q-${question.id}`} className={`${styles.question} ${ask ? styles.marked : ""} ${change ? styles.changed : ""}`}>
      <span className={styles.number}>{number}</span>
      <div className={styles.content}>
        {change && <span className={styles.badge}>{change === "new" ? t.question.new : t.changed}</span>}
        {editing ? (
          <InlineForm
            fields={[
              { key: "prompt", label: t.question.prompt, required: true, multiline: true },
              { key: "answer", label: t.question.answer, required: true },
              { key: "accept", label: t.question.accept, hint: t.question.acceptHint, multiline: true },
              { key: "funFact", label: t.question.funFact, multiline: true },
            ]}
            initial={{ prompt: question.prompt, answer: question.answer, accept: question.accept.join("\n"), funFact: question.funFact }}
            lang={lang}
            onSave={({ accept, ...values }) =>
              save(
                inCategory(categoryId, (c) => ({
                  ...c,
                  questions: c.questions.map((q) =>
                    q.id === question.id
                      ? { ...q, ...values, accept: accept.split("\n").map((a) => a.trim()).filter(Boolean), media: editing.media }
                      : q,
                  ),
                })),
              )
            }
            onClose={() => setEditing(null)}
          >
            {kind !== "text" && <ClipEditor media={editing.media} answer={question.answer} language={lang} onChange={(media) => setEditing({ media })} />}
          </InlineForm>
        ) : (
          <>
            <p className={styles.prompt} lang={lang}>{question.prompt}</p>
            <p className={styles.answer}><span className={ui.muted}>{t.question.answer}:</span> <strong lang={lang}>{question.answer}</strong></p>
            {question.accept.length > 0 && <p className={ui.muted}>{t.question.accept}: <span lang={lang}>{question.accept.join("; ")}</span></p>}
            {question.funFact && <p className={ui.muted} lang={lang}>{question.funFact}</p>}
            {question.media && <ClipPlayer media={question.media} />}
            {noClip && (
              <div className={`${ui.warning} ${ui.row}`}>
                <strong>{t.question.noClip}</strong>
                <button type="button" className={ui.button} onClick={edit}>{t.question.addClip}</button>
              </div>
            )}
          </>
        )}
        {action.error && <p className={ui.error} role="alert">{t.notSaved(t.message(action.error))}</p>}
        {ask && onAsk && <AskNote about="question" ask={ask} onChange={onAsk} />}
      </div>
      {!editing && (
        <div className={styles.actions}>
          {onAsk && (
            <button type="button" className={ui.quiet} aria-label={t.question.swapName(number)} aria-pressed={ask?.action === "replace"} onClick={() => toggle("replace")}>{t.question.swap}</button>
          )}
          <Menu name={t.question.moreName(number)}>
            {onAsk && (
              <button type="button" className={menu.item} aria-pressed={ask?.action === "adjust"} onClick={() => toggle("adjust")}>{t.giveFeedback}</button>
            )}
            <button type="button" className={menu.item} aria-label={t.question.editName(number)} onClick={edit}>{t.question.edit}</button>
            <div data-keep-open>
              <ConfirmButton
                label={t.delete}
                name={t.question.deleteName(number)}
                className={menu.item}
                question={t.question.deleteQuestion}
                confirm={t.question.deleteConfirm}
                disabled={action.pending}
                onConfirm={() =>
                  action.run(() => save(inCategory(categoryId, (c) => ({ ...c, questions: c.questions.filter((q) => q.id !== question.id) }))))
                }
              />
            </div>
          </Menu>
        </div>
      )}
    </li>
  );
}

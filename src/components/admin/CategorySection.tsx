"use client";

import { useState, type CSSProperties } from "react";
import { matFor } from "@/lib/mats";
import type { Category, Quiz } from "@/lib/types";
import { AskNote } from "./AskNote";
import type { AskControls } from "./asks";
import type { compare } from "./changes";
import { ConfirmButton } from "./ConfirmButton";
import { FoldButton, FoldedSummary } from "./Fold";
import { useHosted } from "./Hosted";
import { InlineForm } from "./InlineForm";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import { Menu } from "./Menu";
import { QuestionItem } from "./QuestionItem";
import type { Save } from "./QuizScreen";
import { useAction } from "./useAction";
import menu from "./Menu.module.css";
import styles from "./review.module.css";
import ui from "./ui.module.css";

const moved = (categories: Category[], id: string, by: number) => {
  const next = [...categories];
  const from = next.findIndex((c) => c.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

/** Changes one category inside the latest saved quiz. */
export const inCategory = (id: string, change: (category: Category) => Category) => (quiz: Quiz) => ({
  categories: quiz.categories.map((c) => (c.id === id ? change(c) : c)),
});

export function CategorySection({ category, index, total, lang, save, asks, changes, folded, onFold }: {
  category: Category;
  index: number;
  total: number;
  lang: string;
  save: Save;
  asks: AskControls;
  changes: ReturnType<typeof compare>;
  folded: boolean;
  onFold: (folded: boolean) => void;
}) {
  const t = useStrings();
  const hosted = useHosted();
  const [editing, setEditing] = useState(false);
  const action = useAction();
  const mat = matFor(index);
  const ask = asks.asks.categories[category.id];
  const change = changes.category(category);
  const replacing = ask?.action === "replace";
  // What these buttons open is in the part that folds.
  const request = (action: "replace" | "revise") => {
    const on = ask?.action !== action;
    asks.setCategory(category.id, on ? { action, note: ask?.note ?? "" } : null);
    if (on) onFold(false);
  };
  const move = (by: number) => action.run(() => save((q) => ({ categories: moved(q.categories, category.id, by) })));

  return (
    <article id={`c-${category.id}`} className={styles.category} style={{ "--ground": mat.ground, "--shade": mat.shade, "--on-ground": mat.text } as CSSProperties}>
      <header className={styles.band}>
        <div className={styles.bandHead}>
          <Mat index={index} kind={category.kind} />
          <div className={styles.bandTitle}>
            <h3><FoldButton folded={folded} onFold={onFold} controls={`b-${category.id}`} lang={lang}>{category.title}</FoldButton></h3>
            {category.blurb && <p lang={lang}>{category.blurb}</p>}
            {change && <span className={styles.badge}>{change === "new" ? t.category.new : t.category.titleChanged}</span>}
            {folded && <FoldedSummary categories={[category]} asks={asks} changes={changes} />}
          </div>
        </div>
        <div className={styles.bandActions}>
          {!hosted && (
            <>
              <button type="button" className={ui.button} aria-pressed={replacing} onClick={() => request("replace")}>
                {t.category.newSubject}
              </button>
              <button type="button" className={ui.button} aria-pressed={ask?.action === "revise"} onClick={() => request("revise")}>
                {t.giveFeedback}
              </button>
            </>
          )}
          <Menu name={t.home.moreName(category.title)} className={ui.button}>
            <button type="button" className={menu.item} onClick={() => { setEditing(true); onFold(false); }}>{t.category.editTitle}</button>
            <button type="button" className={menu.item} aria-label={t.category.moveUpName(category.title)} disabled={index === 0 || action.pending} onClick={() => move(-1)}>{t.category.moveUp}</button>
            <button type="button" className={menu.item} aria-label={t.category.moveDownName(category.title)} disabled={index === total - 1 || action.pending} onClick={() => move(1)}>{t.category.moveDown}</button>
            <div data-keep-open>
              <ConfirmButton
                label={t.category.remove}
                name={t.category.removeName(category.title)}
                className={menu.item}
                question={t.category.removeQuestion}
                confirm={t.category.removeConfirm}
                disabled={total === 1 || action.pending}
                onConfirm={() =>
                  action.run(async () => {
                    await save((q) => ({ categories: q.categories.filter((c) => c.id !== category.id) }));
                    asks.setCategory(category.id, null);
                  })
                }
              />
            </div>
          </Menu>
        </div>
      </header>

      {action.error && <p className={ui.error} role="alert">{t.notSaved(t.message(action.error))}</p>}
      <div id={`b-${category.id}`} className={styles.body} hidden={folded}>
        {editing && (
          <InlineForm
            fields={[
              { key: "title", label: t.category.title, required: true, maxLength: 120 },
              { key: "blurb", label: t.category.blurb, hint: t.category.blurbHint, maxLength: 200 },
            ]}
            initial={{ title: category.title, blurb: category.blurb }}
            lang={lang}
            onSave={(values) => save(inCategory(category.id, (c) => ({ ...c, ...values })))}
            onClose={() => setEditing(false)}
          />
        )}
        {ask && <AskNote about="category" ask={ask} onChange={(next) => asks.setCategory(category.id, next)} />}
        {replacing && <p className={ui.muted}>{t.category.replacing}</p>}
        {category.questions.length === 0 && <p className={ui.muted}>{t.category.empty}</p>}
        <ol className={styles.questions}>
          {category.questions.map((question, i) => (
            <QuestionItem
              key={question.id}
              question={question}
              number={i + 1}
              categoryId={category.id}
              kind={category.kind}
              lang={lang}
              save={save}
              ask={asks.asks.questions[question.id]}
              onAsk={replacing || hosted ? null : (next) => asks.setQuestion(question.id, next)}
              change={changes.question(question)}
            />
          ))}
        </ol>
      </div>
    </article>
  );
}

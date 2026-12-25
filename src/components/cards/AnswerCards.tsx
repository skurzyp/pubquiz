"use client";

import { useState, type CSSProperties } from "react";
import { roundsOf } from "@/lib/deck";
import { matFor } from "@/lib/mats";
import type { CategoryKind, Setup } from "@/lib/types";
import { Icon } from "@/components/play/Icon";
import { stringsFor, tie } from "@/components/play/strings";
import styles from "./cards.module.css";

export interface CardCategory {
  id: string;
  title: string;
  kind: CategoryKind;
  count: number;
}

interface Props {
  quizId: string;
  title: string;
  language: Setup["language"];
  categories: CardCategory[];
  hasTiebreaker: boolean;
}

/** More lines than this per category would not stack three high on A4, so they go in two columns. */
const SINGLE_COLUMN_MAX = 5;

export function AnswerCards({ quizId, title, language, categories, hasTiebreaker }: Props) {
  const [teams, setTeams] = useState("4");
  const [tiebreakLine, setTiebreakLine] = useState(hasTiebreaker);
  const t = stringsFor(language);
  const rounds = roundsOf(categories.map((category, index) => ({ ...category, index })));
  const copies = Math.min(30, Math.max(1, Math.floor(Number(teams)) || 1));

  const card = (group: (typeof rounds)[number], r: number) => (
    <article key={r} className={styles.card} lang={language}>
      <header className={styles.head}>
        <p className={styles.quiz}>{tie(title)}</p>
        <h2>{t.round(r + 1)}</h2>
      </header>
      <p className={styles.field}>{t.card.team}</p>
      <p className={styles.field}>{t.card.markedBy}</p>
      {group.map((c) => (
        <section key={c.id} className={styles.category}>
          <h3>
            <span className={styles.mark} style={{ "--mat": matFor(c.index).ground } as CSSProperties}>
              {c.index + 1}
            </span>
            {tie(c.title)}
            <span className={styles.kind}>
              {c.kind !== "text" && <Icon name={c.kind} />}
              {c.kind !== "text" && t.kinds[c.kind]}
            </span>
          </h3>
          <ol
            className={styles.lines}
            style={{ "--columns": c.count > SINGLE_COLUMN_MAX ? 2 : 1, "--rows": c.count > SINGLE_COLUMN_MAX ? Math.ceil(c.count / 2) : c.count } as CSSProperties}
          >
            {Array.from({ length: c.count }, (_, i) => (
              <li key={i}>
                <span>{i + 1}</span>
                <span className={styles.writing} />
                <span className={styles.box} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      <footer className={styles.foot}>
        {tiebreakLine && r === rounds.length - 1 && <p className={styles.field}>{t.card.tiebreaker}</p>}
        <p className={styles.total}>
          {t.card.total}
          <span className={styles.totalBox} />
        </p>
      </footer>
    </article>
  );

  return (
    <main className={styles.page}>
      <div className={styles.toolbar}>
        <a href={`/quiz/${quizId}`}>Back to the quiz</a>
        <h1>Answer cards</h1>
        <label>
          Teams
          <input type="number" min={1} max={30} value={teams} onChange={(e) => setTeams(e.target.value)} />
        </label>
        {hasTiebreaker && (
          <label>
            <input type="checkbox" checked={tiebreakLine} onChange={(e) => setTiebreakLine(e.target.checked)} />
            Tie-break line on the last card
          </label>
        )}
        <button type="button" onClick={() => window.print()} disabled={rounds.length === 0}>
          Print
        </button>
        <p>
          {rounds.length === 0
            ? "This quiz has no categories yet."
            : `${copies * rounds.length} A4 pages: one card per team for each round. Print at 100% scale.`}
        </p>
      </div>
      {Array.from({ length: copies }, (_, team) => (
        <div key={team} className={styles.set}>
          {rounds.map(card)}
        </div>
      ))}
    </main>
  );
}

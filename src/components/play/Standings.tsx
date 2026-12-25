import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { race } from "@/components/motion/standings";
import { matFor } from "@/lib/mats";
import { boardAfter, type Row } from "@/lib/scores";
import { CATEGORIES_PER_ROUND, type Category, type Scores } from "@/lib/types";
import { Fit } from "./Fit";
import { Icon } from "./Icon";
import type { Strings } from "./strings";
import styles from "./standings.module.css";

/** One sentence about what has just happened at the top. */
function headline(before: Row[], after: Row[], isLast: boolean, hasTiebreaker: boolean, t: Strings) {
  const [first, second] = after;
  if (second?.rank === 1) return isLast && hasTiebreaker ? t.levelAtEnd : t.level;
  if (isLast) return t.winner(first.team.name);
  return before[0].rank === 1 && before[1]?.rank !== 1 && before[0].team.id === first.team.id ? t.stillLeads(first.team.name) : t.newLeader(first.team.name);
}

/** The results slide once the round's points are in. It goes from the standings before the round, or from what it showed last, to the new ones. */
export function Standings({ categories, scores, round, isLast, hasTiebreaker, t }: { categories: Category[]; scores: Scores; round: number; isLast: boolean; hasTiebreaker: boolean; t: Strings }) {
  const before = useMemo(() => boardAfter(categories, scores, round - 1), [categories, scores, round]);
  const after = useMemo(() => boardAfter(categories, scores, round), [categories, scores, round]);
  const board = useRef<HTMLDivElement>(null);
  /** What the board has settled on; an interrupted race starts again from there. */
  const settled = useRef<Row[]>(null);

  useLayoutEffect(
    () => race(board.current!, settled.current ?? before, after, { arriving: !settled.current, last: isLast, onSettled: () => (settled.current = after) }),
    [before, after, isLast],
  );

  const first = (round - 1) * CATEGORIES_PER_ROUND;
  const soFar = categories.slice(0, round * CATEGORIES_PER_ROUND);
  const possible = soFar.reduce((n, c) => n + c.questions.length, 0);
  // Bars share the scale of the best team, but one point never looks like a landslide.
  const scale = Math.max(after[0].total, before[0].total, possible / 2, 1);

  return (
    <div ref={board} className={styles.board} style={{ "--teams": after.length, "--scale": scale } as CSSProperties}>
      <header className={styles.head}>
        <div>
          <h1>{isLast ? t.finalStandings : t.standings(round)}</h1>
          <Fit className={styles.headline}><span data-headline>{headline(before, after, isLast, hasTiebreaker, t)}</span></Fit>
        </div>
        <ul className={styles.legend}>
          {soFar.slice(first).map((category, i) => (
            <li key={category.id}>
              <span data-legend={first + i} style={{ background: matFor(first + i).ground, color: matFor(first + i).text }}>{first + i + 1}</span>
              <strong>{category.title}</strong>
            </li>
          ))}
        </ul>
      </header>
      <ol className={styles.strips}>
        {after.map((row, place) => (
          <li key={row.team.id} data-team={row.team.id} data-leading={row.rank === 1} className={styles.strip} style={{ "--place": place } as CSSProperties}>
            <span className={styles.rank} data-rank>{row.rank}</span>
            <Icon name="crown" className={styles.crown} />
            <span className={styles.name}><span>{row.team.name}</span></span>
            <span className={styles.bars}>
              {row.points.map((points, i) => (
                <span
                  key={soFar[i].id}
                  data-points
                  className={i < first ? styles.earlier : undefined}
                  style={{ "--points": points, "--ground": matFor(i).ground, "--shade": matFor(i).shade, "--on": matFor(i).text } as CSSProperties}
                >
                  {points || ""}
                </span>
              ))}
            </span>
            <span className={styles.total} data-total>{row.total}</span>
          </li>
        ))}
      </ol>
      <canvas className={styles.confetti} />
    </div>
  );
}

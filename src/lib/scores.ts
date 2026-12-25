import { roundsOf } from "./deck";
import type { Category, Scores, ScoresPatch, Team } from "./types";

/** Teams, points and who is ahead, as pure functions. One right answer is one point. */

export const NO_SCORES: Scores = { teams: [], points: {} };

/** One team's line on the board. */
export interface Row {
  team: Team;
  /** Points in each category so far, in the order of the evening. */
  points: number[];
  total: number;
  /** Level teams share a rank. 0 before the first round. */
  rank: number;
}

/** Whether a round's points are in, so that its results can be shown. */
export const isScored = (categories: { id: string }[], scores: Scores | undefined) =>
  !!scores?.teams.length && categories.every((c) => Object.hasOwn(scores.points, c.id));

/** The standings after so many rounds, best first. Level teams stay in the order they were in the round before. */
export function boardAfter(categories: { id: string }[], scores: Scores, rounds: number): Row[] {
  let rows: Row[] = scores.teams.map((team) => ({ team, points: [], total: 0, rank: 0 }));
  for (const round of roundsOf(categories).slice(0, rounds)) {
    rows = rows
      .map((row) => {
        const points = [...row.points, ...round.map((c) => scores.points[c.id]?.[row.team.id] ?? 0)];
        return { ...row, points, total: points.reduce((a, b) => a + b, 0) };
      })
      .sort((a, b) => b.total - a.total);
    rows = rows.map((row) => ({ ...row, rank: rows.findIndex((r) => r.total === row.total) + 1 }));
  }
  return rows;
}

/** The scores after a change from the panel, or the reason it can't be made. */
export function applyScores(categories: Category[], before: Scores = NO_SCORES, patch: ScoresPatch): Scores | string {
  const teams = patch.teams ?? before.teams;
  for (const [categoryId, points] of Object.entries(patch.points ?? {})) {
    const category = categories.find((c) => c.id === categoryId);
    if (!category || Object.keys(points).some((id) => !teams.some((t) => t.id === id))) return "The quiz has changed since you opened it. Reload the page and try again.";
    if (Object.values(points).some((n) => n > category.questions.length)) return "A team can't have more points than there are questions.";
  }
  return { teams, points: { ...(patch.clear ? {} : before.points), ...patch.points } };
}

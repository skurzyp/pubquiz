import { roundsOf } from "./deck";
import { MAX_TEAMS, type Category, type Scores, type ScoresPatch, type Team } from "./types";

/** Teams, points and who is ahead, as pure functions. One right answer is one point. */

export const NO_SCORES: Scores = { teams: [], points: {} };

// Shown to the organiser, translated in messages.ts.
export const QUIZ_CHANGED = "The quiz has changed since you opened it. Reload the page and try again.";
export const TOO_MANY_POINTS = "A team can't have more points than there are questions.";
export const TOO_MANY_TEAMS = "There is no room for another team on the results slide.";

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

/** The scores after a change from a panel, or the reason it can't be made. Another panel may have changed them meanwhile. */
export function applyScores(categories: Category[], before: Scores = NO_SCORES, { team, removeTeam, points: sent = {}, clear }: ScoresPatch): Scores | string {
  let { teams } = before;
  if (team) teams = teams.some((t) => t.id === team.id) ? teams.map((t) => (t.id === team.id ? team : t)) : [...teams, team];
  teams = teams.filter((t) => t.id !== removeTeam);
  if (teams.length > MAX_TEAMS) return TOO_MANY_TEAMS;
  const playing = (id: string) => teams.some((t) => t.id === id);

  const points = clear ? {} : { ...before.points };
  for (const [categoryId, byTeam] of Object.entries(sent)) {
    const category = categories.find((c) => c.id === categoryId);
    if (!category || !Object.keys(byTeam).every(playing)) return QUIZ_CHANGED;
    if (Object.values(byTeam).some((n) => n > category.questions.length)) return TOO_MANY_POINTS;
    points[categoryId] = { ...points[categoryId], ...byTeam };
  }
  // A round played only by teams that are gone, such as in a rehearsal, has not been played.
  const kept = Object.entries(points).map(([id, byTeam]) => [id, Object.fromEntries(Object.entries(byTeam).filter(([teamId]) => playing(teamId)))] as const);
  return { teams, points: Object.fromEntries(kept.filter(([, byTeam]) => Object.keys(byTeam).length > 0)) };
}

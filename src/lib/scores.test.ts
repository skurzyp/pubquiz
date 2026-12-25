import { describe, expect, it } from "vitest";
import { applyScores, boardAfter, isScored, QUIZ_CHANGED, TOO_MANY_POINTS, TOO_MANY_TEAMS } from "./scores";
import { MAX_TEAMS, type Category, type Scores } from "./types";

const category = (n: number, questions = 5): Category => ({
  id: `c${n}`, kind: "text", title: `C${n}`, blurb: "",
  questions: Array.from({ length: questions }, (_, i) => ({ id: `c${n}q${i}`, prompt: "?", answer: "!", accept: [], funFact: "", media: null })),
});
const categories = [1, 2, 3, 4, 5, 6].map((n) => category(n));
const teams = ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase() }));
/** Points per team, category by category. */
const scores = (...points: Record<string, number>[]): Scores => ({ teams, points: Object.fromEntries(points.map((p, i) => [`c${i + 1}`, p])) });
const places = (s: Scores, round: number) => boardAfter(categories, s, round).map((r) => [r.team.id, r.total, r.rank]);

describe("boardAfter", () => {
  const evening = scores(
    { a: 5, b: 1, c: 2 }, { a: 2, b: 2, c: 2 }, { a: 1, b: 1, c: 1 },
    { a: 0, b: 5, c: 1 }, { a: 1, b: 5, c: 1 }, { a: 0, b: 1, c: 1 },
  );

  it("starts level and unranked, in the order teams were entered", () => {
    expect(places(evening, 0)).toEqual([["a", 0, 0], ["b", 0, 0], ["c", 0, 0]]);
  });

  it("counts only the rounds asked for, and lets the lead change", () => {
    expect(places(evening, 1)).toEqual([["a", 8, 1], ["c", 5, 2], ["b", 4, 3]]);
    expect(places(evening, 2)).toEqual([["b", 15, 1], ["a", 9, 2], ["c", 8, 3]]);
  });

  it("keeps the points of every category", () => {
    expect(boardAfter(categories, evening, 2)[0].points).toEqual([1, 2, 1, 5, 5, 1]);
    expect(boardAfter(categories, evening, 1)[0].points).toEqual([5, 2, 1]);
  });

  it("gives level teams the same rank and leaves them in the order they were in", () => {
    const level = scores({ a: 1, b: 3, c: 1 }, {}, {}, { a: 2, b: 0, c: 3 }, {}, {});
    expect(places(level, 1)).toEqual([["b", 3, 1], ["a", 1, 2], ["c", 1, 2]]);
    expect(places(level, 2)).toEqual([["c", 4, 1], ["b", 3, 2], ["a", 3, 2]]);
  });

  it("counts a team that joined late as zero until then", () => {
    const late = { ...scores({ a: 3 }, { a: 0 }, { a: 0 }), teams: [...teams, { id: "d", name: "D" }] };
    expect(places(late, 1).at(-1)).toEqual(["d", 0, 2]);
  });
});

describe("isScored", () => {
  it("needs teams and every category of the round", () => {
    const round = categories.slice(0, 3);
    expect(isScored(round, scores({ a: 1 }, { a: 1 }))).toBe(false);
    expect(isScored(round, scores({ a: 1 }, { a: 1 }, { a: 1 }))).toBe(true);
    expect(isScored(round, { teams: [], points: scores({}, {}, {}).points })).toBe(false);
    expect(isScored(round, undefined)).toBe(false);
  });
});

describe("applyScores", () => {
  const before = scores({ a: 1, b: 1, c: 1 });

  it("changes only the points sent, so that two open panels don't undo each other", () => {
    const after = applyScores(categories, before, { points: { c1: { b: 4 }, c2: { a: 5, b: 0, c: 2 } } });
    expect(after).toEqual({ teams, points: { c1: { a: 1, b: 4, c: 1 }, c2: { a: 5, b: 0, c: 2 } } });
  });

  it("adds and renames one team, leaving the others alone", () => {
    const owls = { id: "d", name: "Owls" };
    expect(applyScores(categories, before, { team: owls })).toEqual({ teams: [...teams, owls], points: before.points });
    expect(applyScores(categories, before, { team: { id: "b", name: "Bees" } })).toEqual({ teams: [teams[0], { id: "b", name: "Bees" }, teams[2]], points: before.points });
    expect(applyScores(categories, undefined, { team: owls })).toEqual({ teams: [owls], points: {} });
  });

  it("removes a team with its points, and forgets a round once nobody who played it is left", () => {
    const without = applyScores(categories, before, { removeTeam: "a" }) as Scores;
    expect(without).toEqual({ teams: teams.slice(1), points: { c1: { b: 1, c: 1 } } });
    const rehearsal = applyScores(categories, scores({ a: 1 }, { a: 1 }, { a: 1 }), { removeTeam: "a" }) as Scores;
    expect(isScored(categories.slice(0, 3), rehearsal)).toBe(false);
  });

  it("clears points without touching teams", () => {
    expect(applyScores(categories, before, { clear: true })).toEqual({ teams, points: {} });
  });

  it("refuses more points than questions, more teams than fit, and categories or teams that are gone", () => {
    expect(applyScores(categories, before, { points: { c1: { a: 6 } } })).toBe(TOO_MANY_POINTS);
    expect(applyScores(categories, before, { points: { gone: { a: 1 } } })).toBe(QUIZ_CHANGED);
    expect(applyScores(categories, before, { points: { c1: { gone: 1 } } })).toBe(QUIZ_CHANGED);
    const full = { teams: Array.from({ length: MAX_TEAMS }, (_, i) => ({ id: `t${i}`, name: "T" })), points: {} };
    expect(applyScores(categories, full, { team: { id: "new", name: "N" } })).toBe(TOO_MANY_TEAMS);
    expect(applyScores(categories, full, { team: { id: "t1", name: "N" } })).toMatchObject({ teams: { length: MAX_TEAMS } });
  });
});

import { describe, expect, it } from "vitest";
import { buildDeck, clamp, next, previous, type Position } from "./deck";
import type { Category } from "./types";

const category = (n: number, questions = 2): Category => ({
  id: `c${n}`, kind: "text", title: `C${n}`, blurb: "",
  questions: Array.from({ length: questions }, (_, i) => ({ id: `c${n}q${i}`, prompt: "?", answer: "!", accept: [], funFact: "", media: null })),
});
const quiz = (n: number, tiebreaker = true) => ({
  categories: Array.from({ length: n }, (_, i) => category(i + 1)),
  tiebreaker: tiebreaker ? { prompt: "?", answer: "7", funFact: "" } : null,
});
const types = (n: number, t = true) => buildDeck(quiz(n, t)).map((s) => s.type);

describe("buildDeck", () => {
  it("asks three categories, then swaps cards and validates them", () => {
    const cat = ["category", "question", "question", "recap"];
    expect(types(3)).toEqual([
      "intro", "rules", ...cat, ...cat, ...cat, "swap", "answers", "answers", "answers", "scores",
      "tiebreaker", "tiebreaker-answer", "end",
    ]);
  });

  it("repeats rounds until categories run out, with a shorter last round", () => {
    const deck = buildDeck(quiz(7));
    expect(deck.filter((s) => s.type === "swap").map((s) => s.categories.length)).toEqual([3, 3, 1]);
    expect(deck.filter((s) => s.type === "scores").map((s) => s.isLast)).toEqual([false, false, true]);
    expect(deck.filter((s) => s.type === "answers").map((s) => s.categoryIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("leaves the tiebreaker out when there is none", () => {
    expect(types(1, false)).toEqual(["intro", "rules", "category", "question", "question", "recap", "swap", "answers", "scores", "end"]);
  });
});

describe("navigation", () => {
  const deck = buildDeck(quiz(4));

  it("reveals answers one click at a time", () => {
    const slide = deck.findIndex((s) => s.type === "answers");
    expect(next(deck, { slide, step: 0 })).toEqual({ slide, step: 1 });
    expect(next(deck, { slide, step: 2 })).toEqual({ slide: slide + 1, step: 0 });
  });

  it("walks back along exactly the same path", () => {
    const path: Position[] = [{ slide: 0, step: 0 }];
    for (;;) {
      const n = next(deck, path.at(-1)!);
      if (n === path.at(-1)) break;
      path.push(n);
    }
    let pos = path.at(-1)!;
    for (const expected of path.slice(0, -1).reverse()) expect((pos = previous(deck, pos))).toEqual(expected);
    expect(previous(deck, pos)).toEqual(pos);
  });

  it("clamps stale or broken positions", () => {
    expect(clamp(deck, { slide: 999, step: 9 })).toEqual({ slide: deck.length - 1, step: 0 });
    expect(clamp(deck, { slide: NaN, step: -1 })).toEqual({ slide: 0, step: 0 });
  });
});

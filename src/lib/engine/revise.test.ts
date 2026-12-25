import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import sample from "../../../fixtures/sample.json";
import { createQuiz, getQuiz, updateQuiz } from "@/lib/store";
import type { Quiz, Revision } from "@/lib/types";
import { ask } from "./claude";
import { runRevision } from "./revise";

vi.mock("server-only", () => ({}));
vi.mock("./claude", () => ({ ask: vi.fn(), ClaudeUnavailable: class extends Error {} }));
beforeAll(() => {
  process.env.QUIZ_DATA_DIR = mkdtempSync(path.join(tmpdir(), "quiz-revise-"));
});
beforeEach(() => {
  vi.mocked(ask).mockReset();
});

const original = sample as unknown as Quiz;
const run = async (id: string, revision: Revision) => {
  await createQuiz({ ...original, id });
  const signal = new AbortController().signal;
  await runRevision(id, revision, { signal, save: (change) => updateQuiz(id, change) });
  return (await getQuiz(id))!;
};
const adjust: Revision = {
  overall: "",
  categories: [],
  questions: [{ categoryId: "c2", questionId: "q7", action: "adjust", note: "reword" }],
};
const draft = {
  prompt: "Czyj to przebój i jak się nazywa?",
  answer: "Queen – Don't Stop Me Now",
  accept: [],
  funFact: "x",
  clip: { artist: "Queen", title: "Don't Stop Me Now" },
};

describe("runRevision", () => {
  it("changes only the requested question and keeps its clip when the answer stays", async () => {
    vi.mocked(ask)
      .mockResolvedValueOnce({ questions: [{ ...draft, id: "q7", newClip: false }] })
      .mockResolvedValueOnce({ results: [{ index: 0, verdict: "ok", problem: "", question: null }] });
    const quiz = await run("adjust", adjust);

    expect(quiz).toMatchObject({ status: "review", pass: 2, error: null });
    expect(quiz.previous).toEqual({ categories: original.categories, tiebreaker: original.tiebreaker });
    const expected = structuredClone(original.categories);
    const { prompt, answer, accept, funFact } = draft;
    Object.assign(expected[1].questions[1], { prompt, answer, accept, funFact });
    expect(quiz.categories).toEqual(expected);
    const untouched = (categories: typeof expected) =>
      JSON.stringify(categories.flatMap((c) => c.questions).filter((q) => q.id !== "q7"));
    expect(untouched(quiz.categories)).toBe(untouched(original.categories));
    expect(quiz.tiebreaker).toEqual(original.tiebreaker);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("revising a category reuses the questions the note didn't touch", async () => {
    const [first, ...rest] = original.categories[0].questions;
    vi.mocked(ask)
      .mockResolvedValueOnce({
        title: "Nowy tytuł",
        blurb: "b",
        questions: [
          { prompt: "Nowe?", answer: "Tak", accept: [], funFact: "", from: null, changed: true, newClip: false },
          ...rest.map((q) => ({ ...q, prompt: "ignored", from: q.id, changed: false, newClip: false })),
        ],
      })
      .mockResolvedValueOnce({ results: [] });
    const quiz = await run("category", {
      overall: "",
      categories: [{ categoryId: "c1", action: "revise", note: "n" }],
      questions: [],
    });
    const changed = quiz.categories[0];
    expect(changed).toMatchObject({ id: "c1", title: "Nowy tytuł" });
    expect(changed.questions.slice(1)).toEqual(rest);
    expect(changed.questions[0].id).not.toBe(first.id);
    expect(quiz.categories.slice(1)).toEqual(original.categories.slice(1));
  });

  it("leaves the content alone when anything fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(ask).mockRejectedValue(new Error("boom"));
    const quiz = await run("failing", adjust);
    expect(quiz).toMatchObject({ status: "review", pass: 1, previous: null });
    expect(quiz.error).toContain("boom");
    expect(quiz.categories).toEqual(original.categories);
    expect(ask).toHaveBeenCalledTimes(2);
  });
});

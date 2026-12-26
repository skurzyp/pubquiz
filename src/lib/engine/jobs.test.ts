import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createQuiz, getQuiz } from "@/lib/store";
import type { Quiz } from "@/lib/types";
import { cancelJob, isRunning, loadQuiz, recover, removeQuiz, startJob, type Job } from "./jobs";

vi.mock("server-only", () => ({}));
beforeAll(() => {
  process.env.QUIZ_DATA_DIR = mkdtempSync(path.join(tmpdir(), "quiz-jobs-"));
});

afterEach(() => vi.unstubAllEnvs());

const category = { id: "c", kind: "text" as const, title: "T", blurb: "", questions: [] };
const quiz = (id: string, more: Partial<Quiz> = {}): Quiz => ({
  id,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  status: "generating",
  setup: {
    title: "Q", language: "en", group: "g", ageFrom: 20, ageTo: 30, interests: "", avoid: "",
    difficulty: "medium", categoryCount: 1, musicCount: 0, filmCount: 0, questionsPerCategory: 3,
  },
  pass: 0,
  previous: null,
  progress: null,
  error: null,
  categories: [],
  tiebreaker: null,
  ...more,
});

/** A job that waits to be released, then tries to write. */
async function held(id: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let job!: Job;
  let finished!: Promise<void>;
  await startJob(id, async () => true, (j) => {
    job = j;
    return (finished = gate.then(async () => void (await j.save((q) => ({ ...q, status: "review", error: "late write" })))));
  });
  return { job, release, finished: () => finished };
}

describe("jobs", () => {
  it("runs one job per quiz", async () => {
    await createQuiz(quiz("one"));
    const first = await held("one");
    expect(await startJob("one", async () => true, async () => {})).toBeNull();
    first.release();
    await first.finished();
    await vi.waitFor(() => expect(isRunning("one")).toBe(false));
  });

  it("fails a cancelled draft and drops its late writes", async () => {
    await createQuiz(quiz("two"));
    const running = await held("two");
    const cancelled = await cancelJob("two");
    expect(cancelled).toMatchObject({ status: "failed", error: "You stopped it." });
    expect(running.job.signal.aborted).toBe(true);
    running.release();
    await running.finished();
    expect(await getQuiz("two")).toMatchObject({ status: "failed", error: "You stopped it." });
  });

  it("returns a cancelled revision to review, unchanged", async () => {
    await createQuiz(quiz("three", { categories: [category] }));
    await held("three");
    expect(await cancelJob("three")).toMatchObject({ status: "review", error: null, categories: [category] });
  });

  it("doesn't bring a deleted quiz back", async () => {
    await createQuiz(quiz("four"));
    const running = await held("four");
    await removeQuiz("four");
    running.release();
    await running.finished();
    expect(await getQuiz("four")).toBeNull();
  });

  it("recovers quizzes orphaned by a restart", async () => {
    await createQuiz(quiz("five"));
    await createQuiz(quiz("six", { categories: [category] }));
    expect(await loadQuiz("five")).toMatchObject({ status: "failed", error: expect.stringContaining("interrupted") });
    expect(await loadQuiz("six")).toMatchObject({ status: "review", error: expect.stringContaining("interrupted") });
  });

  it("leaves a quiz alone on Vercel, where the job runs on another computer", async () => {
    await createQuiz(quiz("seven"));
    const saved = (await getQuiz("seven"))!;
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await recover(saved)).toBe(saved);
  });
});

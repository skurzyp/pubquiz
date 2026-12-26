import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQuiz, deleteQuiz, getQuiz, listQuizzes, updateQuiz } from "./store";
import type { Quiz } from "./types";

vi.mock("server-only", () => ({}));

/** The hashes in the pretend database. The script it runs is the one compare-and-set there is. */
const database = vi.hoisted(() => new Map<string, string>());
vi.mock("@upstash/redis", () => ({
  Redis: class {
    hget = async (_: string, id: string) => database.get(id) ?? null;
    hvals = async () => [...database.values()];
    hset = async (_: string, fields: Record<string, string>) => void Object.entries(fields).forEach(([id, text]) => database.set(id, text));
    hdel = async (_: string, id: string) => void database.delete(id);
    eval = async (_: string, __: string[], [id, before, after]: string[]) => {
      // Sent twice, as the real client does when the first answer gets lost.
      for (let sent = 0; sent < 2; sent++) {
        const saved = database.get(id);
        if (sent === 1) return saved === after ? 1 : 0;
        if (saved !== before) return 0;
        database.set(id, after);
      }
    };
  },
}));

const quiz = (id: string, createdAt = "2026-01-01T00:00:00Z") => ({ id, createdAt, updatedAt: createdAt, status: "review", pass: 0 }) as Quiz;
const nextPass = (q: Quiz): Quiz => ({ ...q, pass: q.pass + 1 });

function useDatabase() {
  vi.stubEnv("KV_REST_API_URL", "https://example.test");
  vi.stubEnv("KV_REST_API_TOKEN", "token");
}

beforeEach(() => {
  database.clear();
  for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "VERCEL", "VERCEL_ENV"]) vi.stubEnv(name, "");
  vi.stubEnv("QUIZ_DATA_DIR", mkdtempSync(path.join(tmpdir(), "quiz-store-")));
});
afterEach(() => vi.unstubAllEnvs());

describe.each([["files", () => {}], ["a database", useDatabase]])("quizzes in %s", (_, use) => {
  beforeEach(use);

  it("come back as they were saved, newest first", async () => {
    await createQuiz(quiz("old"));
    await createQuiz(quiz("new", "2026-02-01T00:00:00Z"));
    expect(await getQuiz("old")).toEqual(quiz("old"));
    expect((await listQuizzes()).map((q) => q.id)).toEqual(["new", "old"]);
  });

  it("are gone once deleted, also for an update", async () => {
    await createQuiz(quiz("one"));
    await deleteQuiz("one");
    expect(await getQuiz("one")).toBeNull();
    expect(await updateQuiz("one", nextPass)).toBeNull();
    expect(await listQuizzes()).toEqual([]);
  });

  it("keep every one of many updates at once", async () => {
    await createQuiz(quiz("one"));
    await Promise.all(Array.from({ length: 10 }, () => updateQuiz("one", nextPass)));
    expect(await getQuiz("one")).toMatchObject({ pass: 10 });
  });

  it("aren't written when nothing changes", async () => {
    await createQuiz(quiz("one"));
    expect(await updateQuiz("one", (q) => q)).toEqual(quiz("one"));
    expect(await getQuiz("one")).toEqual(quiz("one"));
  });

  it("refuse ids that could lead elsewhere", async () => {
    await expect(createQuiz(quiz("../one"))).rejects.toThrow();
    expect(await getQuiz("../one")).toBeNull();
    expect(await updateQuiz("../one", nextPass)).toBeNull();
  });
});

describe("quizzes in a database", () => {
  beforeEach(useDatabase);

  it("apply a change again when another server saved in the meantime", async () => {
    await createQuiz(quiz("one"));
    let interfere = true;
    const saved = await updateQuiz("one", (q) => {
      if (interfere) database.set("one", JSON.stringify({ ...q, error: "from elsewhere" }));
      interfere = false;
      return nextPass(q);
    });
    expect(saved).toMatchObject({ pass: 1, error: "from elsewhere" });
    expect(await getQuiz("one")).toEqual(saved);
  });

  it("don't bring back a quiz that another server deleted in the meantime", async () => {
    await createQuiz(quiz("one"));
    expect(await updateQuiz("one", (q) => (database.delete("one"), nextPass(q)))).toBeNull();
    expect(database.size).toBe(0);
  });
});

it("never falls back to files on Vercel", async () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  await expect(listQuizzes()).rejects.toThrow("KV_REST_API_URL");
  await expect(getQuiz("one")).rejects.toThrow("KV_REST_API_URL");
});

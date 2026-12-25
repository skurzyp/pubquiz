import "server-only";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Quiz, QuizSummary } from "./types";

/**
 * Quizzes as one JSON file each. This module is the only place that knows where
 * they live, so moving to hosted storage means reimplementing these functions.
 */
const dir = () => path.resolve(/*turbopackIgnore: true*/ process.env.QUIZ_DATA_DIR ?? path.join(process.cwd(), "data", "quizzes"));
const VALID_ID = /^[a-z0-9-]{1,64}$/;
const fileFor = (id: string) => path.join(dir(), `${id}.json`);

// Survives dev-server module reloads, which would otherwise lose the queue.
const shared = globalThis as typeof globalThis & { __quizLocks?: Map<string, Promise<unknown>> };
const locks = (shared.__quizLocks ??= new Map());

/** Runs work on one quiz strictly one at a time, so concurrent updates never overwrite each other. */
function serialised<T>(id: string, work: () => Promise<T>): Promise<T> {
  const run = (locks.get(id) ?? Promise.resolve()).then(work, work);
  const settled = run.catch(() => undefined);
  locks.set(id, settled);
  void settled.then(() => { if (locks.get(id) === settled) locks.delete(id); });
  return run;
}

async function write(quiz: Quiz): Promise<void> {
  await mkdir(dir(), { recursive: true });
  const temporary = `${fileFor(quiz.id)}.${crypto.randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(quiz, null, 2));
  await rename(temporary, fileFor(quiz.id));
}

export async function getQuiz(id: string): Promise<Quiz | null> {
  if (!VALID_ID.test(id)) return null;
  try {
    return JSON.parse(await readFile(fileFor(id), "utf8")) as Quiz;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function createQuiz(quiz: Quiz): Promise<void> {
  if (!VALID_ID.test(quiz.id)) throw new Error("Invalid quiz id");
  await serialised(quiz.id, () => write(quiz));
}

/** Applies a change to the latest saved version. Returns null when the quiz no longer exists. */
export function updateQuiz(id: string, change: (quiz: Quiz) => Quiz): Promise<Quiz | null> {
  return serialised(id, async () => {
    const current = await getQuiz(id);
    if (!current) return null;
    const updated = { ...change(current), id, updatedAt: new Date().toISOString() };
    await write(updated);
    return updated;
  });
}

export async function deleteQuiz(id: string): Promise<void> {
  if (!VALID_ID.test(id)) return;
  await serialised(id, () => rm(fileFor(id), { force: true }));
}

/** Full quizzes, newest first. */
export async function listQuizzes(): Promise<Quiz[]> {
  const files = await readdir(dir()).catch(() => [] as string[]);
  const quizzes = await Promise.all(files.filter((f) => f.endsWith(".json")).map((f) => getQuiz(f.slice(0, -5))));
  return quizzes.filter((q) => q !== null).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const summarise = (quiz: Quiz): QuizSummary => ({
  id: quiz.id,
  title: quiz.setup.title,
  status: quiz.status,
  language: quiz.setup.language,
  categoryTitles: quiz.categories.map((c) => c.title),
  questionCount: quiz.categories.reduce((n, c) => n + c.questions.length, 0),
  createdAt: quiz.createdAt,
  updatedAt: quiz.updatedAt,
});

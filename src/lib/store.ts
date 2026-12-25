import "server-only";
import { shelf } from "./shelf";
import type { Quiz, QuizSummary } from "./types";

/** Quizzes by id. Where they are kept is up to the shelf. */
const VALID_ID = /^[a-z0-9-]{1,64}$/;
const parse = (text: string) => JSON.parse(text) as Quiz;
const serialize = (quiz: Quiz) => JSON.stringify(quiz, null, 2);

// Survives dev-server module reloads, which would otherwise lose the queue.
const shared = globalThis as typeof globalThis & { __quizLocks?: Map<string, Promise<unknown>> };
const locks = (shared.__quizLocks ??= new Map());

/** Runs work on one quiz strictly one at a time, so concurrent updates in this process never overwrite each other. */
function serialised<T>(id: string, work: () => Promise<T>): Promise<T> {
  const run = (locks.get(id) ?? Promise.resolve()).then(work, work);
  const settled = run.catch(() => undefined);
  locks.set(id, settled);
  void settled.then(() => { if (locks.get(id) === settled) locks.delete(id); });
  return run;
}

export async function getQuiz(id: string): Promise<Quiz | null> {
  if (!VALID_ID.test(id)) return null;
  const text = await shelf().read(id);
  return text === null ? null : parse(text);
}

export async function createQuiz(quiz: Quiz): Promise<void> {
  if (!VALID_ID.test(quiz.id)) throw new Error("Invalid quiz id");
  await serialised(quiz.id, () => shelf().write(quiz.id, serialize(quiz)));
}

/**
 * Applies a change to the latest saved version. Returns null when the quiz no longer exists.
 * `change` returns the same object to leave it as it is, and runs again when another server saved in the meantime, so it must not build on its earlier run.
 */
export async function updateQuiz(id: string, change: (quiz: Quiz) => Quiz): Promise<Quiz | null> {
  if (!VALID_ID.test(id)) return null;
  return serialised(id, async () => {
    for (;;) {
      const before = await shelf().read(id);
      if (before === null) return null;
      const current = parse(before);
      const changed = change(current);
      if (changed === current) return current;
      const updated = { ...changed, id, updatedAt: new Date().toISOString() };
      if (await shelf().replace(id, before, serialize(updated))) return updated;
    }
  });
}

export async function deleteQuiz(id: string): Promise<void> {
  if (!VALID_ID.test(id)) return;
  await serialised(id, () => shelf().remove(id));
}

/** Full quizzes, newest first. */
export async function listQuizzes(): Promise<Quiz[]> {
  return (await shelf().readAll()).map(parse).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

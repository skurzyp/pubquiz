import { createQuiz, getQuiz, updateQuiz } from "@/lib/store";
import type { Quiz, Revision, Setup } from "@/lib/types";
import { runDraft } from "./draft";
import { startJob } from "./jobs";
import { runRevision } from "./revise";
import { newId } from "./run";

/** Each returns null when the quiz already has a job running (or has gone). */

export async function createDraft(setup: Setup): Promise<Quiz> {
  const now = new Date().toISOString();
  const quiz: Quiz = {
    id: newId(),
    createdAt: now,
    updatedAt: now,
    status: "generating",
    setup,
    pass: 0,
    previous: null,
    progress: { startedAt: now, message: "Choosing categories", steps: [] },
    error: null,
    categories: [],
    tiebreaker: null,
  };
  await startJob(quiz.id, () => createQuiz(quiz).then(() => quiz), (job) => runDraft(quiz.id, job));
  return quiz;
}

const markGenerating = (id: string, message: string) => async () => {
  const updated = await updateQuiz(id, (q) => ({
    ...q,
    status: "generating",
    error: null,
    progress: { startedAt: new Date().toISOString(), message, steps: [] },
  }));
  if (!updated) throw new Error("Quiz disappeared");
  return updated;
};

export const retryDraft = (id: string) => startJob(id, markGenerating(id, "Choosing categories"), (job) => runDraft(id, job));

export const reviseQuiz = (id: string, revision: Revision) =>
  startJob(id, markGenerating(id, "Reading your notes"), (job) => runRevision(id, revision, job));

export async function undo(id: string): Promise<Quiz | null> {
  if (!(await getQuiz(id))) return null;
  return updateQuiz(id, (q) =>
    q.status === "generating" || !q.previous
      ? q
      : {
          ...q,
          ...q.previous,
          previous: { categories: q.categories, tiebreaker: q.tiebreaker },
          status: "review",
          error: null,
        },
  );
}

import { isHosted } from "@/lib/hosting";
import { deleteQuiz, getQuiz, updateQuiz } from "@/lib/store";
import type { Quiz } from "@/lib/types";

/** The agent's background work: at most one job per quiz, living only as long as this server process. */

export interface Job {
  signal: AbortSignal;
  /** Saves a change, unless this job has been stopped in the meantime. */
  save(change: (quiz: Quiz) => Quiz): Promise<unknown>;
}

// On globalThis so that dev-server reloads and separate route bundles see the same jobs.
const shared = globalThis as typeof globalThis & { __quizJobs?: Map<string, AbortController> };
const jobs = (shared.__quizJobs ??= new Map());

export const isRunning = (id: string) => jobs.has(id);

/**
 * Claims the quiz, lets `prepare` mark it as generating, then runs `work` in the background.
 * Resolves to what `prepare` saved, or null when the quiz already has a job.
 */
export async function startJob<T>(id: string, prepare: () => Promise<T>, work: (job: Job) => Promise<void>): Promise<T | null> {
  if (jobs.has(id)) return null;
  const controller = new AbortController();
  // Claimed before the first await, so a second request can't slip in and recovery doesn't see it as stale.
  jobs.set(id, controller);
  const release = () => {
    if (jobs.get(id) === controller) jobs.delete(id);
  };
  const job: Job = {
    signal: controller.signal,
    // Checked inside the update, which is serialised: nothing lands after a cancel.
    save: (change) => updateQuiz(id, (quiz) => (controller.signal.aborted ? quiz : change(quiz))),
  };
  let prepared: T;
  try {
    prepared = await prepare();
  } catch (error) {
    release();
    throw error;
  }
  void work(job)
    .catch((error) => console.error(`[quiz ${id}] job crashed:`, error))
    .finally(release);
  return prepared;
}

function abort(id: string) {
  jobs.get(id)?.abort();
  jobs.delete(id);
}

const settled = (quiz: Quiz, message: string | null): Quiz => ({
  ...quiz,
  status: quiz.categories.length ? "review" : "failed",
  progress: null,
  error: quiz.categories.length && message === STOPPED ? null : message,
});

const STOPPED = "You stopped it.";
const INTERRUPTED = "The agent was interrupted before it finished (the app restarted). Start it again.";

/** A quiz left "generating" with no job here was cut off by a restart. Except on Vercel: there the job runs on the owner's computer. */
export async function recover(quiz: Quiz): Promise<Quiz> {
  if (quiz.status !== "generating" || isRunning(quiz.id) || isHosted()) return quiz;
  const updated = await updateQuiz(quiz.id, (q) => (q.status === "generating" && !isRunning(q.id) ? settled(q, INTERRUPTED) : q));
  return updated ?? quiz;
}

export async function loadQuiz(id: string): Promise<Quiz | null> {
  const quiz = await getQuiz(id);
  return quiz && recover(quiz);
}

export async function cancelJob(id: string): Promise<Quiz | null> {
  abort(id);
  return updateQuiz(id, (q) => (q.status === "generating" ? settled(q, STOPPED) : q));
}

export async function removeQuiz(id: string): Promise<void> {
  abort(id);
  await deleteQuiz(id);
}

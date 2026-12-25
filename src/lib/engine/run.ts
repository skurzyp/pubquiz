import { listQuizzes } from "@/lib/store";
import { z } from "zod";
import { TiebreakerSchema, type StepState, type Tiebreaker } from "@/lib/types";
import { ask, ClaudeUnavailable } from "./claude";
import type { Job } from "./jobs";
import * as prompts from "./prompts";
import type { Context } from "./questions";

/** What the first draft and a revision have in common. */

export const newId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 8);

const USED_LIMIT = 200;

export async function usedBefore(exceptId: string): Promise<string> {
  const lines = (await listQuizzes())
    .filter((q) => q.id !== exceptId)
    .flatMap((q) => q.categories.flatMap((c) => c.questions.map((x) => `${x.prompt} → ${x.answer}`)));
  return prompts.alreadyUsed(lines.slice(0, USED_LIMIT));
}

export const startProgress = (job: Job, message: string) =>
  job.save((q) => ({ ...q, progress: { startedAt: new Date().toISOString(), message, steps: [] } }));

export const showSteps = (job: Job, message: string, steps: { id: string; label: string }[]) =>
  job.save((q) => ({
    ...q,
    progress: q.progress && { ...q.progress, message, steps: steps.map((s) => ({ ...s, state: "waiting" as const })) },
  }));

export const setStep = (job: Job, id: string, state: StepState) =>
  job.save((q) => ({
    ...q,
    progress: q.progress && { ...q.progress, steps: q.progress.steps.map((s) => (s.id === id ? { ...s, state } : s)) },
  }));

const CONCURRENCY = 3;

/** Runs the tasks a few at a time, each retried once. The first that still fails stops the rest. */
export async function runTasks(job: Job, tasks: { id: string; label: string; run: (signal: AbortSignal) => Promise<void> }[]) {
  const failure = new AbortController();
  const signal = AbortSignal.any([job.signal, failure.signal]);
  let next = 0;
  let first: Error | undefined;
  const worker = async () => {
    while (next < tasks.length && !signal.aborted) {
      const task = tasks[next++];
      try {
        try {
          await task.run(signal);
        } catch (error) {
          if (signal.aborted || error instanceof ClaudeUnavailable) throw error;
          console.warn(`[quiz] retrying "${task.label}":`, error);
          await task.run(signal);
        }
        await setStep(job, task.id, "done");
      } catch (error) {
        if (signal.aborted) return;
        await setStep(job, task.id, "failed");
        first =
          error instanceof ClaudeUnavailable
            ? error
            : new Error(`"${task.label}" failed twice: ${error instanceof z.ZodError ? "the answer came back in the wrong shape" : (error as Error).message}`);
        failure.abort();
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  job.signal.throwIfAborted();
  if (first) throw first;
}

export async function checkTiebreaker(context: Context, draft: Tiebreaker, note = ""): Promise<Tiebreaker> {
  return ask({
    role: "checker",
    system: prompts.system(context.setup),
    prompt: prompts.checkTiebreaker(draft, note),
    schema: TiebreakerSchema,
    search: true,
    signal: context.signal,
  });
}

export const errorMessage = (error: unknown) =>
  error instanceof z.ZodError ? "Claude's answer came back in the wrong shape." : error instanceof Error ? error.message : String(error);

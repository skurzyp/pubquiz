import { z } from "zod";
import { TiebreakerSchema, type Category, type CategoryKind } from "@/lib/types";
import { getQuiz } from "@/lib/store";
import { ask } from "./claude";
import type { Job } from "./jobs";
import { arrange } from "./order";
import * as prompts from "./prompts";
import { draftSchema, finish, type Draft } from "./questions";
import { checkTiebreaker, errorMessage, newId, runTasks, setStep, showSteps, startProgress, usedBefore } from "./run";

const planned = z.object({ title: z.string().min(1), blurb: z.string(), brief: z.string() });

/** The first pass: plan, then write, check and illustrate every category. */
export async function runDraft(id: string, job: Job): Promise<void> {
  try {
    const quiz = await getQuiz(id);
    if (!quiz) return;
    const { setup } = quiz;
    await startProgress(job, "Choosing categories");
    const used = await usedBefore(id);
    const counts: Record<CategoryKind, number> = {
      text: setup.categoryCount - setup.musicCount - setup.filmCount,
      music: setup.musicCount,
      film: setup.filmCount,
    };
    // One list per kind, each of exact length: the schema itself holds the model to the counts.
    const plan = await ask({
      role: "writer",
      system: prompts.system(setup),
      prompt: prompts.plan(setup, counts, used),
      schema: z.object({
        text: z.array(planned).length(counts.text),
        music: z.array(planned).length(counts.music),
        film: z.array(planned).length(counts.film),
        tiebreaker: TiebreakerSchema,
      }),
      signal: job.signal,
    });
    const categories = arrange(
      (["text", "music", "film"] as const).flatMap((kind) => plan[kind].map((c) => ({ ...c, kind, id: newId() }))),
    );
    await showSteps(job, "Writing and checking the questions", [
      ...categories.map((c) => ({ id: c.id, label: c.title })),
      { id: "tiebreaker", label: setup.language === "pl" ? "Dogrywka" : "Tiebreaker" },
    ]);

    const written = new Map<string, Category>();
    let tiebreaker = plan.tiebreaker;
    await runTasks(job, [
      ...categories.map((category) => ({
        id: category.id,
        label: category.title,
        run: async (signal: AbortSignal) => {
          const context = { setup, signal };
          await setStep(job, category.id, "writing");
          const others = categories.filter((c) => c !== category).map((c) => `${c.title}: ${c.brief}`);
          others.push(`Tiebreaker: ${plan.tiebreaker.prompt}`);
          const { questions } = await ask({
            role: "writer",
            system: prompts.system(setup),
            prompt: prompts.write(setup, category, setup.questionsPerCategory, others, used),
            schema: z.object({ questions: z.array(draftSchema(category.kind)).length(setup.questionsPerCategory) }),
            signal,
          });
          const finished = await finish(context, category, (questions as Draft[]).map((draft) => ({ draft, replaceable: true })), {
            stage: (stage) => setStep(job, category.id, stage),
          });
          const { id: categoryId, kind, title, blurb } = category;
          written.set(categoryId, { id: categoryId, kind, title, blurb, questions: finished.map((q) => ({ id: newId(), ...q })) });
        },
      })),
      {
        id: "tiebreaker",
        label: "Tiebreaker",
        run: async (signal: AbortSignal) => {
          await setStep(job, "tiebreaker", "checking");
          tiebreaker = await checkTiebreaker({ setup, signal }, plan.tiebreaker);
        },
      },
    ]);

    await job.save((q) => ({
      ...q,
      categories: categories.map((c) => written.get(c.id)!),
      tiebreaker,
      status: "review",
      pass: 1,
      progress: null,
      error: null,
    }));
  } catch (error) {
    if (job.signal.aborted) return;
    console.error(`[quiz ${id}] draft failed:`, error);
    await job.save((q) => ({ ...q, status: "failed", progress: null, error: errorMessage(error) }));
  }
}

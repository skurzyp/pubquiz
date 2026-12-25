import { z } from "zod";
import { CategoryKindSchema, type Category, type Question, type Quiz, type QuizContent, type Revision } from "@/lib/types";
import { getQuiz } from "@/lib/store";
import { ask } from "./claude";
import type { Job } from "./jobs";
import * as prompts from "./prompts";
import { normalise } from "./media";
import { draftSchema, finish, type Context, type Draft, type Item } from "./questions";
import { checkTiebreaker, errorMessage, newId, runTasks, setStep, showSteps, startProgress, usedBefore } from "./run";

type CategoryRequest = Revision["categories"][number];
type QuestionRequest = Revision["questions"][number];

export interface Changes {
  categories: CategoryRequest[];
  questions: QuestionRequest[];
  tiebreakerNote: string | null;
}

export const isEmpty = (revision: Revision) => !revision.overall && !revision.categories.length && !revision.questions.length;

/** Ids in a revision that the quiz doesn't have, e.g. from a stale page. */
export const refersToMissing = (quiz: QuizContent, revision: Revision) =>
  revision.categories.some((r) => !quiz.categories.some((c) => c.id === r.categoryId)) ||
  revision.questions.some((r) => !quiz.categories.find((c) => c.id === r.categoryId)?.questions.some((q) => q.id === r.questionId));

const outline = (quiz: QuizContent) =>
  JSON.stringify(
    {
      categories: quiz.categories.map((c) => ({
        categoryId: c.id,
        kind: c.kind,
        title: c.title,
        blurb: c.blurb,
        questions: c.questions.map((q) => ({ questionId: q.id, prompt: q.prompt, answer: q.answer })),
      })),
      tiebreaker: quiz.tiebreaker,
    },
    null,
    1,
  );

/** Turns feedback on the whole quiz into the same kind of requests the host can make by hand. Those win. */
async function changesFor(context: Context, quiz: Quiz, revision: Revision): Promise<Changes> {
  const explicit: Changes = { categories: revision.categories, questions: revision.questions, tiebreakerNote: null };
  if (!revision.overall) return explicit;
  const note = z.string();
  const found = await ask({
    role: "writer",
    system: prompts.system(context.setup),
    prompt: prompts.triage(outline(quiz), revision.overall, JSON.stringify(explicit)),
    schema: z.object({
      categories: z.array(z.object({ categoryId: z.string(), action: z.enum(["replace", "revise"]), note })),
      questions: z.array(z.object({ categoryId: z.string(), questionId: z.string(), action: z.enum(["replace", "adjust"]), note })),
      tiebreakerNote: note.nullable(),
    }),
    signal: context.signal,
  });
  const usable = (r: { categories: CategoryRequest[]; questions: QuestionRequest[] }) => !refersToMissing(quiz, { overall: "", ...r });
  return {
    categories: [
      ...explicit.categories,
      ...found.categories.filter(
        (r) => usable({ categories: [r], questions: [] }) && !explicit.categories.some((e) => e.categoryId === r.categoryId),
      ),
    ],
    questions: [
      ...explicit.questions,
      ...found.questions.filter(
        (r) => usable({ categories: [], questions: [r] }) && !explicit.questions.some((e) => e.questionId === r.questionId),
      ),
    ],
    tiebreakerNote: found.tiebreakerNote,
  };
}

/** Every answer in the quiz except those of the questions being changed. */
const answersBeside = (shared: Shared, category: Category, changing: (questionId: string) => boolean) => [
  ...shared.others.flatMap((c) => c.questions.map((q) => q.answer)),
  ...category.questions.filter((q) => !changing(q.id)).map((q) => q.answer),
];

const describe = (r: { action: string; note: string }) => `${r.action}${r.note ? `: ${r.note}` : ""}`;

const lines = (categories: Category[]) => categories.flatMap((c) => c.questions.map((q) => `${c.title}: ${q.prompt} → ${q.answer}`));

interface Shared {
  quiz: Quiz;
  used: string;
  others: Category[];
  stage: Parameters<typeof finish>[3]["stage"];
}

async function replaceCategory(context: Context, old: Category, note: string, dropped: string[], shared: Shared): Promise<Category> {
  const { quiz, used, others, stage } = shared;
  const { setup } = context;
  await stage("writing");
  const idea = await ask({
    role: "writer",
    system: prompts.system(setup),
    prompt: prompts.replaceCategory(setup, old, note, others.map((c) => c.title), dropped, used),
    schema: z.object({ title: z.string().min(1), kind: CategoryKindSchema, blurb: z.string(), brief: z.string() }),
    signal: context.signal,
  });
  const category = { ...idea, kind: note ? idea.kind : old.kind };
  const count = old.questions.length || quiz.setup.questionsPerCategory;
  const { questions } = await ask({
    role: "writer",
    system: prompts.system(setup),
    prompt: prompts.write(setup, category, count, [...lines(others), ...dropped.map((d) => `Turned down: ${d}`)], used),
    schema: z.object({ questions: z.array(draftSchema(category.kind)).length(count) }),
    signal: context.signal,
  });
  const finished = await finish(context, category, (questions as Draft[]).map((draft) => ({ draft, replaceable: true })), {
    taken: answersBeside(shared, old, () => true),
    stage,
  });
  const { title, kind, blurb } = category;
  return { id: newId(), kind, title, blurb, questions: finished.map((q) => ({ id: newId(), ...q })) };
}

const current = (category: Category) => ({
  questions: category.questions.map(({ media, ...q }) => ({
    ...q,
    clip: media?.provider === "itunes" ? `audio: ${media.artist} – ${media.trackTitle}` : media ? `video: ${media.title}` : null,
  })),
});

async function reviseCategory(
  context: Context,
  category: Category,
  request: CategoryRequest,
  questionRequests: QuestionRequest[],
  shared: Shared,
): Promise<Category> {
  const { setup } = context;
  await shared.stage("writing");
  const note = [
    request.note || "Make it better.",
    ...questionRequests.map((r) => `Question ${r.questionId}: ${describe(r)}`),
  ].join("\n");
  const question = draftSchema(category.kind).extend({ from: z.string().nullable(), changed: z.boolean(), newClip: z.boolean() });
  const answer = await ask({
    role: "writer",
    system: prompts.system(setup),
    prompt: prompts.reviseCategory(setup, category, current(category), note, lines(shared.others), shared.used),
    schema: z.object({ title: z.string().min(1), blurb: z.string(), questions: z.array(question).min(1).max(8) }),
    signal: context.signal,
  });

  const claimed = new Set<string>();
  const slots = (answer.questions as (Draft & { from: string | null; changed: boolean; newClip: boolean })[]).map((draft) => {
    // Each existing question can only be continued once, or two would share its id.
    const original = category.questions.find((q) => q.id === draft.from && !claimed.has(q.id));
    if (original) claimed.add(original.id);
    const replaced = questionRequests.some((r) => r.questionId === draft.from && r.action === "replace");
    return { draft, original, untouched: original && !replaced && !draft.changed && !draft.newClip ? original : null, replaced };
  });
  const items: Item[] = slots
    .filter((s) => !s.untouched)
    .map(({ draft: { from: _, changed: __, newClip, ...draft }, original, replaced }) => {
      const keep = original && !replaced && !newClip && normalise(draft.answer) === normalise(original.answer) ? original.media : null;
      return { draft, keep, replaceable: !keep };
    });
  const brief = { kind: category.kind, title: answer.title, blurb: answer.blurb };
  const finished = await finish(context, brief, items, {
    notes: note,
    taken: answersBeside(shared, category, (id) => !slots.some((s) => s.untouched?.id === id)),
    stage: shared.stage,
  });

  let next = 0;
  return {
    ...category,
    title: answer.title,
    blurb: answer.blurb,
    questions: slots.map(({ original, untouched, replaced }) =>
      untouched ? untouched : { id: original && !replaced ? original.id : newId(), ...finished[next++] },
    ),
  };
}

async function changeQuestions(context: Context, category: Category, requests: QuestionRequest[], shared: Shared): Promise<Category> {
  const { setup } = context;
  await shared.stage("writing");
  const question = draftSchema(category.kind).extend({ id: z.string(), newClip: z.boolean() });
  const { questions } = await ask({
    role: "writer",
    system: prompts.system(setup),
    prompt: prompts.rewrite(
      setup,
      category,
      current(category),
      requests.map((r) => ({ id: r.questionId, request: describe(r) })),
      lines(shared.others),
      shared.used,
    ),
    schema: z.object({ questions: z.array(question).length(requests.length) }),
    signal: context.signal,
  });
  const answers = questions as (Draft & { id: string; newClip: boolean })[];
  const items: Item[] = requests.map((request) => {
    const answer = answers.find((a) => a.id === request.questionId);
    if (!answer) throw new Error("a requested question was not returned");
    const { id: _, newClip, ...draft } = answer;
    const original = category.questions.find((q) => q.id === request.questionId)!;
    const keep =
      request.action === "adjust" && !newClip && normalise(draft.answer) === normalise(original.answer) ? original.media : null;
    // An adjusted question stays that question: without a clip the host gets a warning, not a different film.
    const sameAnswer = normalise(draft.answer) === normalise(original.answer);
    return { draft, keep, replaceable: request.action === "replace" || !sameAnswer, fixedAnswer: request.action === "adjust" && sameAnswer };
  });
  const finished = await finish(context, category, items, {
    notes: requests.map(describe).join("\n"),
    taken: answersBeside(shared, category, (id) => requests.some((r) => r.questionId === id)),
    stage: shared.stage,
  });

  const changed = new Map<string, Question>(
    requests.map((r, i) => [r.questionId, { id: r.action === "replace" ? newId() : r.questionId, ...finished[i] }]),
  );
  return { ...category, questions: category.questions.map((q) => changed.get(q.id) ?? q) };
}

/** Applies everything asked for, or nothing: content is only written once all of it has succeeded. */
export async function runRevision(id: string, revision: Revision, job: Job): Promise<void> {
  try {
    const quiz = await getQuiz(id);
    if (!quiz) return;
    const { setup } = quiz;
    await startProgress(job, revision.overall ? "Reading your feedback" : "Making your changes");
    const changes = await changesFor({ setup, signal: job.signal }, quiz, revision);
    const touched = quiz.categories.filter(
      (c) => changes.categories.some((r) => r.categoryId === c.id) || changes.questions.some((r) => r.categoryId === c.id),
    );
    if (!touched.length && !changes.tiebreakerNote)
      throw new Error("The agent didn't find anything to change. Point at a category or question, or say more about what you'd like.");

    const tiebreakerStep = changes.tiebreakerNote ? [{ id: "tiebreaker", label: setup.language === "pl" ? "Dogrywka" : "Tiebreaker" }] : [];
    await showSteps(job, "Making your changes", [...touched.map((c) => ({ id: c.id, label: c.title })), ...tiebreakerStep]);

    const used = await usedBefore(id);
    const dropped = changes.categories
      .filter((r) => r.action === "replace")
      .map((r) => quiz.categories.find((c) => c.id === r.categoryId)!.title);
    const results = new Map<string, Category>();
    let { tiebreaker } = quiz;

    const tasks = touched.map((category) => ({
      id: category.id,
      label: category.title,
      run: async (signal: AbortSignal) => {
        const context = { setup, signal };
        const request = changes.categories.find((r) => r.categoryId === category.id);
        const questions = changes.questions.filter((r) => r.categoryId === category.id);
        const shared: Shared = {
          quiz,
          used,
          others: quiz.categories.filter((c) => c !== category),
          stage: (stage) => setStep(job, category.id, stage),
        };
        results.set(
          category.id,
          request?.action === "replace"
            ? await replaceCategory(context, category, request.note, dropped, shared)
            : request
              ? await reviseCategory(context, category, request, questions, shared)
              : await changeQuestions(context, category, questions, shared),
        );
      },
    }));
    if (changes.tiebreakerNote)
      tasks.push({
        id: "tiebreaker",
        label: "Tiebreaker",
        run: async (signal) => {
          await setStep(job, "tiebreaker", "checking");
          // The checker applies the note and verifies in one go.
          tiebreaker = await checkTiebreaker(
            { setup, signal },
            quiz.tiebreaker ?? { prompt: "(none yet)", answer: "-", funFact: "" },
            changes.tiebreakerNote!,
          );
        },
      });
    await runTasks(job, tasks);

    await job.save((q) => ({
      ...q,
      previous: { categories: quiz.categories, tiebreaker: quiz.tiebreaker },
      categories: quiz.categories.map((c) => results.get(c.id) ?? c),
      tiebreaker,
      status: "review",
      pass: q.pass + 1,
      progress: null,
      error: null,
    }));
  } catch (error) {
    if (job.signal.aborted) return;
    console.error(`[quiz ${id}] revision failed:`, error);
    await job.save((q) => ({ ...q, status: "review", progress: null, error: errorMessage(error) }));
  }
}

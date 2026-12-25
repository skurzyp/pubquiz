import { failure, notFound, type Context } from "@/lib/engine/http";
import { applyScores, NO_SCORES } from "@/lib/scores";
import { getQuiz, updateQuiz } from "@/lib/store";
import { ScoresPatchSchema } from "@/lib/types";

export const runtime = "nodejs";

/** Asked every second or so by the big screen while it waits for results. */
export async function GET(_: Request, { params }: Context) {
  const quiz = await getQuiz((await params).id);
  return quiz ? Response.json(quiz.scores ?? NO_SCORES) : notFound();
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const patch = ScoresPatchSchema.safeParse(await request.json().catch(() => null));
  if (!patch.success) return failure(400, "Those scores couldn't be read. Reload the page and try again.");

  let refusal = "";
  const quiz = await updateQuiz(id, (q) => {
    const scores = applyScores(q.categories, q.scores, patch.data);
    refusal = typeof scores === "string" ? scores : "";
    if (typeof scores !== "string") return { ...q, scores };
    return q;
  });
  if (!quiz) return notFound();
  return refusal ? failure(409, refusal) : Response.json(quiz.scores);
}

import { failure, notFound, outdated, type Context } from "@/lib/engine/http";
import { loadQuiz, removeQuiz } from "@/lib/engine/jobs";
import { updateQuiz } from "@/lib/store";
import { QuizPatchSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: Context) {
  const quiz = await loadQuiz((await params).id);
  return quiz ? Response.json(quiz) : notFound();
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const patch = QuizPatchSchema.safeParse(await request.json().catch(() => null));
  if (!patch.success) return failure(400, patch.error.issues[0].message);
  if (!(await loadQuiz(id))) return notFound();

  let refusal = "";
  let stale = false;
  const { title, basedOn, ...content } = patch.data;
  const quiz = await updateQuiz(id, (q) => {
    refusal = "";
    stale = q.updatedAt !== basedOn;
    // The agent owns the content while it works; an edit now would be overwritten.
    if (q.status === "generating") refusal = "Wait until the agent has finished, then edit.";
    else if (content.status && !(content.categories ?? q.categories).length) refusal = "There is no quiz here yet. Try generating it again.";
    if (refusal || stale) return q;
    return { ...q, ...content, setup: title ? { ...q.setup, title } : q.setup };
  });
  if (!quiz) return notFound();
  if (stale) return outdated();
  if (refusal) return failure(409, refusal);
  return Response.json(quiz);
}

export async function DELETE(_: Request, { params }: Context) {
  await removeQuiz((await params).id);
  return new Response(null, { status: 204 });
}

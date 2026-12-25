import { undo } from "@/lib/engine/actions";
import { busy, failure, notFound, type Context } from "@/lib/engine/http";
import { loadQuiz } from "@/lib/engine/jobs";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: Context) {
  const { id } = await params;
  const quiz = await loadQuiz(id);
  if (!quiz) return notFound();
  if (quiz.status === "generating") return busy();
  if (!quiz.previous) return failure(409, "There's nothing to undo.");
  const undone = await undo(id);
  return undone ? Response.json(undone) : notFound();
}

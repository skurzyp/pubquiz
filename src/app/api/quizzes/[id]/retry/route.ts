import { retryDraft } from "@/lib/engine/actions";
import { busy, failure, notFound, onlyAtHome, type Context } from "@/lib/engine/http";
import { loadQuiz } from "@/lib/engine/jobs";
import { isHosted } from "@/lib/hosting";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: Context) {
  if (isHosted()) return onlyAtHome();
  const { id } = await params;
  const quiz = await loadQuiz(id);
  if (!quiz) return notFound();
  if (quiz.status === "generating") return busy();
  if (quiz.status !== "failed") return failure(409, "This quiz is already written. Send your changes instead.");
  const started = await retryDraft(id);
  return started ? Response.json(started, { status: 202 }) : busy();
}

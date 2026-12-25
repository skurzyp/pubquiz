import { reviseQuiz } from "@/lib/engine/actions";
import { busy, failure, notFound, onlyAtHome, type Context } from "@/lib/engine/http";
import { loadQuiz } from "@/lib/engine/jobs";
import { isEmpty, refersToMissing } from "@/lib/engine/revise";
import { isHosted } from "@/lib/hosting";
import { RevisionSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Context) {
  if (isHosted()) return onlyAtHome();
  const { id } = await params;
  const revision = RevisionSchema.safeParse(await request.json().catch(() => null));
  if (!revision.success) return failure(400, "Those changes couldn't be read. Reload the page and try again.");
  if (isEmpty(revision.data)) return failure(400, "Say what you'd like changed first.");

  const quiz = await loadQuiz(id);
  if (!quiz) return notFound();
  if (quiz.status === "generating") return busy();
  if (!quiz.categories.length) return failure(409, "There is no quiz here yet. Try generating it again.");
  if (refersToMissing(quiz, revision.data)) return failure(400, "The quiz has changed since you opened it. Reload the page and try again.");

  const started = await reviseQuiz(id, revision.data);
  return started ? Response.json(started, { status: 202 }) : busy();
}

import { createDraft } from "@/lib/engine/actions";
import { atHomeOnly, failure } from "@/lib/engine/http";
import { recover } from "@/lib/engine/jobs";
import { listQuizzes, summarise } from "@/lib/store";
import { SetupSchema } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const quizzes = await Promise.all((await listQuizzes()).map(recover));
  return Response.json(quizzes.map(summarise));
}

export const POST = atHomeOnly(async (request: Request) => {
  const setup = SetupSchema.safeParse(await request.json().catch(() => null));
  if (!setup.success) {
    const { path, message } = setup.error.issues[0];
    return failure(400, `${path.join(".") || "Setup"}: ${message}`);
  }
  const { id } = await createDraft(setup.data);
  return Response.json({ id }, { status: 201 });
});

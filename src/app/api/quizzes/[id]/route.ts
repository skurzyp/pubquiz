import { deleteQuiz, getQuiz, updateQuiz } from "@/lib/store";
import { QuizPatchSchema } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };
const notFound = () => Response.json({ error: "This quiz doesn't exist." }, { status: 404 });

export async function GET(_: Request, { params }: Context) {
  const quiz = await getQuiz((await params).id);
  return quiz ? Response.json(quiz) : notFound();
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const patch = QuizPatchSchema.safeParse(await request.json().catch(() => null));
  if (!patch.success) return Response.json({ error: patch.error.issues[0].message }, { status: 400 });

  let busy = false;
  const { title, ...content } = patch.data;
  const quiz = await updateQuiz(id, (q) => {
    // The agent owns the content while it works; an edit now would be overwritten.
    if ((busy = q.status === "generating")) return q;
    return { ...q, ...content, setup: title ? { ...q.setup, title } : q.setup };
  });
  if (!quiz) return notFound();
  if (busy) return Response.json({ error: "Wait until the agent has finished, then edit." }, { status: 409 });
  return Response.json(quiz);
}

export async function DELETE(_: Request, { params }: Context) {
  await deleteQuiz((await params).id);
  return new Response(null, { status: 204 });
}

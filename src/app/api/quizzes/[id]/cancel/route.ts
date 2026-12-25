import { notFound, type Context } from "@/lib/engine/http";
import { cancelJob } from "@/lib/engine/jobs";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: Context) {
  const quiz = await cancelJob((await params).id);
  return quiz ? Response.json(quiz) : notFound();
}

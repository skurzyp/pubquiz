import { notFound, onlyAtHome, type Context } from "@/lib/engine/http";
import { cancelJob } from "@/lib/engine/jobs";
import { isHosted } from "@/lib/hosting";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: Context) {
  if (isHosted()) return onlyAtHome();
  const quiz = await cancelJob((await params).id);
  return quiz ? Response.json(quiz) : notFound();
}

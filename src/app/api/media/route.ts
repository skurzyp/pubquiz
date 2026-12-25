import { failure } from "@/lib/engine/http";
import { MediaRequestSchema, resolveMedia, youtubeId } from "@/lib/engine/media";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = MediaRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return failure(400, body.error.issues[0].message);
  if (body.data.provider === "youtube" && !youtubeId(body.data.url))
    return failure(400, "That doesn't look like a YouTube video link.");
  const media = await resolveMedia(body.data);
  if (media) return Response.json({ media });
  return failure(
    404,
    body.data.provider === "youtube"
      ? "That video doesn't exist or can't be played outside YouTube."
      : "No playable original of that song was found. Check the artist and title.",
  );
}

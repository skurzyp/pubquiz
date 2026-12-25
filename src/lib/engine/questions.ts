import { z } from "zod";
import type { Media, Question, Setup } from "@/lib/types";
import { ask } from "./claude";
import { findSong, findTheme, isSceneOf, normalise, youtubeId, youtubeTitle } from "./media";
import * as prompts from "./prompts";

/** From drafted questions to finished ones: fact check, then clips. */

export interface Context {
  setup: Setup;
  signal: AbortSignal;
}

const base = {
  prompt: z.string().min(1),
  answer: z.string().min(1),
  accept: z.array(z.string()),
  funFact: z.string(),
};
const songClip = z.object({ artist: z.string(), title: z.string() });
const filmClip = z.object({
  type: z.enum(["scene", "soundtrack"]),
  originalTitle: z.string(),
  localTitle: z.string().describe("Release title in the quiz language"),
  year: z.number().int(),
  scene: z.string(),
  composer: z.string(),
  track: z.string(),
});
type SongClip = z.infer<typeof songClip>;
type FilmClip = z.infer<typeof filmClip>;
export type Draft = z.infer<z.ZodObject<typeof base>> & { clip?: SongClip | FilmClip };

export function draftSchema(kind: prompts.Brief["kind"]): z.ZodType<Draft> & z.ZodObject {
  if (kind === "music") return z.object({ ...base, clip: songClip });
  if (kind === "film") return z.object({ ...base, clip: filmClip });
  return z.object(base);
}

export interface Item {
  draft: Draft;
  /** An existing clip that stays with the question. */
  keep?: Media | null;
  /** Whether the question may be swapped for another when its clip can't be found. */
  replaceable: boolean;
  /** The host only asked to adjust it, so a missing clip mustn't turn it into a different question. */
  fixedAnswer?: boolean;
}

export type Finished = Omit<Question, "id">;
export type Stage = "writing" | "checking" | "finding-clips";

async function check(context: Context, category: prompts.Brief, drafts: Draft[], notes: string): Promise<Draft[]> {
  const schema = z.object({
    results: z.array(
      z.object({
        index: z.number().int(),
        verdict: z.enum(["ok", "fixed", "replaced"]),
        problem: z.string(),
        question: draftSchema(category.kind).nullable(),
      }),
    ),
  });
  const { results } = await ask({
    role: "checker",
    system: prompts.system(context.setup),
    prompt: prompts.check(category, drafts, notes),
    schema,
    search: true,
    signal: context.signal,
  });
  return drafts.map((draft, index) => {
    const result = results.find((r) => r.index === index);
    return result && result.verdict !== "ok" && result.question ? (result.question as Draft) : draft;
  });
}

const NAME_THE_FILM = {
  soundtrack: { pl: "Z jakiego filmu pochodzi ta muzyka?", en: "Which film is this music from?" },
  scene: { pl: "Z jakiego filmu pochodzi ta scena?", en: "Which film is this scene from?" },
} as const;

/** A question written for one kind of clip can only ask for the film once it plays the other kind. */
function nameTheFilm(question: Finished, film: FilmClip, plays: FilmClip["type"], language: Setup["language"]) {
  question.prompt = NAME_THE_FILM[plays][language];
  question.answer = film.localTitle;
  question.accept = normalise(film.originalTitle) === normalise(film.localTitle) ? [] : [film.originalTitle];
}

async function findScenes(context: Context, clips: { index: number; clip: FilmClip }[]) {
  if (!clips.length) return new Map<number, Media>();
  const { scenes } = await ask({
    role: "checker",
    system: "You find YouTube videos of film scenes. You only report URLs you actually saw in search results.",
    prompt: prompts.findScenes(clips.map(({ index, clip }) => ({ index, film: clip.originalTitle, year: clip.year, scene: clip.scene }))),
    schema: z.object({
      scenes: z.array(
        z.object({
          index: z.number().int(),
          candidates: z.array(z.object({ url: z.string(), startSec: z.number().int(), endSec: z.number().int() })),
        }),
      ),
    }),
    search: true,
    signal: context.signal,
  });

  const found = new Map<number, Media>();
  for (const { index, clip } of clips) {
    for (const candidate of scenes.find((s) => s.index === index)?.candidates ?? []) {
      const videoId = youtubeId(candidate.url);
      const title = videoId && (await youtubeTitle(videoId, context.signal));
      if (!videoId || !title || !isSceneOf(title, [clip.originalTitle, clip.localTitle])) continue;
      const startSec = Math.max(0, candidate.startSec);
      const length = candidate.endSec - startSec;
      const endSec = startSec + (length >= 20 && length <= 40 ? length : 30);
      found.set(index, { provider: "youtube", videoId, startSec, endSec, title });
      break;
    }
  }
  return found;
}

async function addClips(context: Context, kind: prompts.Brief["kind"], items: Item[]): Promise<Finished[]> {
  const { setup, signal } = context;
  const needsClip = (item: Item) => kind !== "text" && !item.keep && item.draft.clip !== undefined;
  const scenes = await findScenes(
    context,
    items.flatMap((item, index) => {
      const clip = item.draft.clip as FilmClip | undefined;
      return kind === "film" && needsClip(item) && clip?.type === "scene" ? [{ index, clip }] : [];
    }),
  );

  const finished: Finished[] = [];
  for (const [index, item] of items.entries()) {
    const { clip, prompt, answer, accept, funFact } = item.draft;
    const question: Finished = { prompt, answer, accept, funFact, media: item.keep ?? null };
    if (needsClip(item) && kind === "music") question.media = await findSong(clip as SongClip, setup.language, signal);
    if (needsClip(item) && kind === "film") {
      const film = clip as FilmClip;
      question.media = scenes.get(index) ?? null;
      if (!question.media && !(item.fixedAnswer && film.type === "scene")) {
        question.media = await findTheme({ artist: film.composer, title: film.track, film: film.originalTitle }, setup.language, signal);
        // A question written for a scene becomes a "name that film" one over its music.
        if (question.media && film.type === "scene") nameTheFilm(question, film, "soundtrack", setup.language);
      }
    }
    finished.push(question);
  }
  if (kind !== "film") return finished;

  // Music that isn't on iTunes: a scene from the same film is the next best thing.
  const silent = finished.flatMap((question, index) => {
    const clip = items[index].draft.clip as FilmClip | undefined;
    const asksForFilm = clip && [clip.localTitle, clip.originalTitle].some((t) => normalise(t) === normalise(question.answer));
    return !question.media && clip?.type === "soundtrack" && asksForFilm ? [{ index, clip }] : [];
  });
  for (const [index, media] of await findScenes(context, silent)) {
    finished[index].media = media;
    nameTheFilm(finished[index], items[index].draft.clip as FilmClip, "scene", setup.language);
  }
  return finished;
}

export async function finish(
  context: Context,
  category: prompts.Brief,
  items: Item[],
  /** taken: answers used elsewhere in the quiz, which a replacement mustn't repeat. */
  options: { notes?: string; taken?: string[]; stage: (stage: Stage) => Promise<unknown> },
): Promise<Finished[]> {
  if (!items.length) return [];
  await options.stage("checking");
  const checked = await check(context, category, items.map((i) => i.draft), options.notes ?? "");
  // A clip stays only as long as the answer it belongs to does.
  const settled = items.map((item, i) => ({
    ...item,
    draft: checked[i],
    keep: normalise(checked[i].answer) === normalise(item.draft.answer) ? item.keep : null,
  }));
  if (category.kind !== "text") await options.stage("finding-clips");
  const finished = await addClips(context, category.kind, settled);

  const missing = finished.flatMap((q, i) => (category.kind !== "text" && !q.media && items[i].replaceable ? [i] : []));
  if (!missing.length) return finished;
  const taken = [...(options.taken ?? []), ...finished.map((q) => q.answer)];
  console.info(`[quiz] no clip for ${missing.map((i) => JSON.stringify(settled[i].draft.clip)).join(", ")}; asking for replacements`);
  const { questions } = await ask({
    role: "writer",
    system: prompts.system(context.setup),
    prompt: `No playable clip could be found for some questions. Write ${missing.length} replacement question(s) built on other, very widely available ${category.kind === "music" ? "songs" : "films"}.

${prompts.header(category)}

${prompts.rulesFor(category.kind)}

Couldn't be played:
${missing.map((i) => JSON.stringify(settled[i].draft.clip)).join("\n")}

Answers already in the quiz, don't repeat:
${taken.join("\n")}`,
    schema: z.object({ questions: z.array(draftSchema(category.kind)).length(missing.length) }),
    signal: context.signal,
  });
  await options.stage("checking");
  const replacements = await check(context, category, questions as Draft[], options.notes ?? "");
  await options.stage("finding-clips");
  const retried = await addClips(context, category.kind, replacements.map((draft) => ({ draft, replaceable: false })));
  missing.forEach((at, i) => {
    const repeated = taken.some((answer) => normalise(answer) === normalise(retried[i].answer));
    if (retried[i].media && !repeated) finished[at] = retried[i];
  });
  return finished;
}

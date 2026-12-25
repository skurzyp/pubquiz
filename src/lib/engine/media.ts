import { z } from "zod";
import type { Media } from "@/lib/types";

/** Turns "this song" or "this YouTube address" into a clip that is known to play. */

export const MediaRequestSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("itunes"),
    artist: z.string().trim().min(1).max(200),
    title: z.string().trim().min(1).max(200),
    language: z.enum(["pl", "en"]),
  }),
  z
    .object({
      provider: z.literal("youtube"),
      url: z.string().trim().min(1).max(500),
      startSec: z.number().int().min(0),
      endSec: z.number().int().min(1),
    })
    .refine((r) => r.endSec > r.startSec, { message: "The clip has to end after it starts.", path: ["endSec"] }),
]);
export type MediaRequest = z.infer<typeof MediaRequestSchema>;

export async function resolveMedia(request: MediaRequest, signal?: AbortSignal): Promise<Media | null> {
  if (request.provider === "itunes") return findSong(request, request.language, signal);
  const id = youtubeId(request.url);
  if (!id) return null;
  const title = await youtubeTitle(id, signal);
  return title === null ? null : { provider: "youtube", videoId: id, startSec: request.startSec, endSec: request.endSec, title };
}

export const normalise = (text: string) =>
  text
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .normalize("NFKD")
    .replace(/\p{M}|['’`]/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const hasWords = (text: string, words: string) => words !== "" && ` ${text} `.includes(` ${words} `);

// ---- iTunes ----

export interface Track {
  artistName: string;
  trackName: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  releaseDate?: string;
}

const IMITATION = /\b(karaoke|tribute|cover|covers|made famous|originally performed|in the style of|lullaby|8 bit)\b/;
const OTHER_TAKE = /\b(live|remix|remixed|rmx|mix|extended|rework|instrumental|acoustic|demo|rerecorded|re recorded|sped up|slowed|reprise|na zywo|koncert)\b/;
/** A bare year after the title, as in "Witajcie w naszej bajce 2023", marks a new recording. */
const NEW_RECORDING = /^\s*(19|20)\d\d\b/;
const MINOR_VARIANT = /\b(edit|version|wersja)\b/;
/** Additions to a track name that don't make it a different recording. */
const HARMLESS = /\b(remaster(ed)?( version)?|(19|20)\d\d|feat .*|ft .*|from .*)\b/g;

const baseTitle = (name: string) => normalise(name.replace(/\s*[([].*?[)\]]/g, "").replace(/\s+-\s+.*$/, "")) || normalise(name);

export interface Wanted {
  artist: string;
  title: string;
  /** Soundtracks: the track may be filed under another performer, on the film's album. */
  film?: string;
}

/** The result that is this very recording, preferring the original studio one; null if none is. */
export function pickTrack(results: Track[], wanted: Wanted): Track | null {
  const artist = normalise(wanted.artist.split(/\s+(?:feat\.?|ft\.?|featuring|x)\s+|\s*[&,]\s*/i)[0]);
  const title = baseTitle(wanted.title);
  const film = wanted.film ? normalise(wanted.film) : "";
  const scored = results.flatMap((track) => {
    if (!track.previewUrl) return [];
    const performer = normalise(track.artistName);
    const album = normalise(track.collectionName ?? "");
    const full = normalise(track.trackName);
    const byArtist = hasWords(performer, artist) || hasWords(artist, performer);
    if (!byArtist && !(film && hasWords(album, film))) return [];
    const base = baseTitle(track.trackName);
    const exact = base === title || full === normalise(wanted.title);
    if (!exact && !(film && (hasWords(full, title) || hasWords(title, base)))) return [];
    // Judge only what the track adds to the wanted title, so "Live and Let Die" isn't taken for a live take.
    const addition = full.replace(title, " ");
    const added = addition.replace(HARMLESS, " ").trim();
    const extra = `${added} ${album.replace(HARMLESS, " ")}`;
    if (IMITATION.test(`${extra} ${performer}`)) return [];
    // The whole addition: a mix can hide behind a guest, as in "(feat. Cazzette) [Radio Mix]".
    if (OTHER_TAKE.test(`${addition} ${extra}`)) return [];
    if (NEW_RECORDING.test(addition) && !addition.includes("remaster")) return [];
    const penalty = (byArtist ? 0 : 4) + (exact ? 0 : 2) + (added ? 1 : 0) + (MINOR_VARIANT.test(extra) ? 1 : 0) + (performer === artist ? 0 : 0.5);
    return [{ track, penalty }];
  });
  scored.sort((a, b) => a.penalty - b.penalty || (a.track.releaseDate ?? "9").localeCompare(b.track.releaseDate ?? "9"));
  return scored[0]?.track ?? null;
}

const searches = new Map<string, Track[]>();
const recentCalls: number[] = [];
const PER_MINUTE = 18;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const done = () => (signal?.removeEventListener("abort", stop), resolve());
    const timer = setTimeout(done, ms);
    const stop = () => (clearTimeout(timer), reject(signal!.reason));
    signal?.addEventListener("abort", stop, { once: true });
  });

const limited = (signal?: AbortSignal) =>
  signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000);

async function search(term: string, country: string, signal?: AbortSignal): Promise<Track[]> {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({ entity: "song", limit: "50", country, term })}`;
  const cached = searches.get(url);
  if (cached) return cached;
  for (const backoff of [5_000, 20_000, 40_000, 0]) {
    while (recentCalls.length >= PER_MINUTE) {
      const wait = recentCalls[0] + 60_000 - Date.now();
      if (wait > 0) await sleep(wait, signal);
      else recentCalls.shift();
    }
    recentCalls.push(Date.now());
    const response = await fetch(url, { signal: limited(signal) }).catch(() => null);
    signal?.throwIfAborted();
    if (response?.ok) {
      const results = ((await response.json()) as { results: Track[] }).results;
      searches.set(url, results);
      return results;
    }
    if (response && response.status !== 403 && response.status !== 429 && response.status < 500) break;
    if (backoff) await sleep(backoff, signal);
  }
  return [];
}

async function findTrack(wanted: Wanted, terms: string[], language: "pl" | "en", signal?: AbortSignal): Promise<Media | null> {
  for (const country of language === "pl" ? ["PL", "US"] : ["US", "GB"]) {
    for (const term of terms) {
      const track = pickTrack(await search(term, country, signal), wanted);
      if (track)
        return {
          provider: "itunes",
          audioUrl: track.previewUrl!,
          trackTitle: track.trackName,
          artist: track.artistName,
          artworkUrl: track.artworkUrl100?.replace("100x100", "600x600") ?? null,
        };
    }
  }
  return null;
}

export const findSong = (song: { artist: string; title: string }, language: "pl" | "en", signal?: AbortSignal) =>
  findTrack(song, [`${song.artist} ${song.title}`], language, signal);

export const findTheme = (theme: Required<Wanted>, language: "pl" | "en", signal?: AbortSignal) =>
  findTrack(theme, [`${theme.artist} ${theme.title}`, `${theme.film} ${theme.title}`], language, signal);

// ---- YouTube ----

/** Only the video id is ever taken from a pasted address; the address itself is never fetched. */
export function youtubeId(address: string): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(address) ? address : `https://${address}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id = url.pathname === "/watch" ? url.searchParams.get("v") : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** The video's title when it exists and may be embedded, else null. */
export async function youtubeTitle(id: string, signal?: AbortSignal): Promise<string | null> {
  const query = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, format: "json" });
  const response = await fetch(`https://www.youtube.com/oembed?${query}`, { signal: limited(signal) }).catch(() => null);
  signal?.throwIfAborted();
  if (!response?.ok) return null;
  return ((await response.json().catch(() => null)) as { title?: string } | null)?.title ?? null;
}

/** Whether a video's title looks like it is a scene from one of these films. */
export function isSceneOf(videoTitle: string, filmTitles: string[]): boolean {
  const video = normalise(videoTitle);
  if (/\b(trailer|zwiastun|teaser|review|recenzja|explained|reaction|soundtrack|ost|parody|parodia)\b/.test(video)) return false;
  return filmTitles.some((film) => {
    const main = normalise(film.split(/[:–]| - /)[0]).replace(/^(the|a|an) /, "");
    return hasWords(video, main) || hasWords(video, normalise(film));
  });
}

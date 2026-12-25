import { CATEGORIES_PER_ROUND, type CategoryKind } from "@/lib/types";

/** Running order: music and film categories spread as evenly as possible over the rounds, mid-round first. */
export function arrange<T extends { kind: CategoryKind }>(categories: T[]): T[] {
  const of = (kind: CategoryKind) => categories.filter((c) => c.kind === kind);
  const [music, film, text] = [of("music"), of("film"), of("text")];
  const interactive: T[] = [];
  while (music.length || film.length) {
    // Alternating, larger group first, so one round doesn't get all the music.
    const [first, second] = music.length >= film.length ? [music, film] : [film, music];
    interactive.push(first.shift()!);
    if (second.length) interactive.push(second.shift()!);
  }

  const rounds: (T | undefined)[][] = [];
  for (let left = categories.length; left > 0; left -= CATEGORIES_PER_ROUND)
    rounds.push(new Array(Math.min(left, CATEGORIES_PER_ROUND)).fill(undefined));
  const taken = (round: (T | undefined)[]) => round.filter(Boolean).length;

  for (const category of interactive) {
    // Fewest interactive per seat first, so a short last round isn't the first to get one.
    const round = rounds
      .filter((r) => taken(r) < r.length)
      .sort((a, b) => taken(a) - taken(b) || b.length - a.length)[0];
    const seat = [1, 2, 0].find((i) => i < round.length && !round[i])!;
    round[seat] = category;
  }
  return rounds.flatMap((round) => round.map((seat) => seat ?? text.shift()!));
}

// The results coming in: points land category by category, then the teams race to their new places.
import { animate, createTimeline, steps } from "animejs";
import type { Row } from "@/lib/scores";
import { play, printAcross, reducedMotion, toss } from "./motion";

const keyOf = (category: number) => `c${category}`;

/** What is painted for one team at one moment. Fractions are fine: they are teams and bars on their way. */
interface Pose {
  place: number;
  /** By keyOf(category). An object, because anime.js takes an array for a list of targets. */
  points: Record<string, number>;
  rank: number;
  /** How far the strip has been printed, and how far it is raised over the ones it overtakes. */
  printed: number;
  lift: number;
}

const poseOf = (rows: Row[], id: string, categories: number): Pose => {
  const place = rows.findIndex((r) => r.team.id === id);
  const row = rows[place];
  return {
    // A team added since then comes in from the bottom.
    place: row ? place : rows.length,
    points: Object.fromEntries(Array.from({ length: categories }, (_, i) => [keyOf(i), row?.points[i] ?? 0])),
    rank: row?.rank ?? 0,
    printed: 1,
    lift: 0,
  };
};

/** Everything on a strip that moves is written here, from the marks Standings.tsx leaves on its elements. */
function paint(strip: HTMLElement, pose: Pose) {
  strip.style.setProperty("--place", String(pose.place));
  strip.style.setProperty("--lift", String(pose.lift));
  strip.style.zIndex = pose.lift > 0 ? "1" : "";
  strip.style.clipPath = pose.printed < 1 ? `inset(0 ${100 - pose.printed * 100}% 0 0)` : "";
  strip.dataset.leading = String(pose.rank === 1);
  strip.querySelector("[data-rank]")!.textContent = pose.rank ? String(pose.rank) : "";
  strip.querySelector("[data-total]")!.textContent = String(Math.round(Object.values(pose.points).reduce((a, b) => a + b, 0)));
  strip.querySelectorAll<HTMLElement>("[data-points]").forEach((bar, i) => {
    const points = pose.points[keyOf(i)];
    bar.style.setProperty("--points", String(points));
    bar.textContent = points >= 0.5 ? String(Math.round(points)) : "";
  });
}

/**
 * Takes the board from one state to another. `arriving` prints the strips first. `onSettled` runs once the board
 * shows `to`, straight away for reduced motion; if this is interrupted it never runs. Returns the cleanup.
 */
export function race(board: HTMLElement, from: Row[], to: Row[], { arriving, last, onSettled }: { arriving: boolean; last: boolean; onSettled: () => void }) {
  const categories = to[0]?.points.length ?? 0;
  // Teams removed since then leave no gap behind.
  const start = from.filter((row) => to.some((r) => r.team.id === row.team.id));
  const teams = to.map((row, place) => ({
    strip: board.querySelector<HTMLElement>(`[data-team="${CSS.escape(row.team.id)}"]`)!,
    now: poseOf(start, row.team.id, categories),
    then: { ...poseOf(to, row.team.id, categories), place },
  }));
  const headline = board.querySelector<HTMLElement>("[data-headline]")!;
  const settle = () => {
    for (const { strip, then } of teams) paint(strip, then);
    headline.style.visibility = "";
    onSettled();
  };
  // A later round sent in, or a team renamed, while this one is on screen: nothing here moves.
  const same = teams.every(({ now, then }) => JSON.stringify(now) === JSON.stringify(then));
  if (reducedMotion() || (same && !arriving)) return void settle();

  const cleanups: ((() => void) | undefined)[] = [];
  headline.style.visibility = "hidden";
  if (arriving) for (const { now } of teams) now.printed = 0;
  const show = () => { for (const { strip, now } of teams) paint(strip, now); };
  show();

  const timeline = createTimeline({ onUpdate: show, onComplete: () => {
    settle();
    cleanups.push(play(headline, printAcross));
    const winner = teams[0];
    // A winner is worth a party, and so is a new leader. Teams level at the top have yet to earn it.
    if (teams[1]?.then.rank === 1) return;
    if (last || winner.then.rank !== winner.now.rank || winner.now.place !== 0) cleanups.push(burst(board, winner.strip, last ? 260 : 90));
  } });
  let at = 0;
  if (arriving) {
    teams.forEach(({ now }) => timeline.add(now, { printed: 1, duration: 260, ease: steps(8) }, 300 + now.place * 60));
    at = 300 + teams.length * 60 + 600;
  }

  // The lowest team first, so that the eye ends on the leader.
  const upwards = [...teams].sort((a, b) => b.now.place - a.now.place);
  for (let c = 0; c < categories; c++) {
    const key = keyOf(c);
    const scoring = upwards.filter(({ now, then }) => now.points[key] !== then.points[key]);
    if (!scoring.length) continue;
    const name = board.querySelector(`[data-legend="${c}"]`);
    timeline.call(() => void cleanups.push(play(name, toss)), at);
    scoring.forEach(({ now, then }, i) => timeline.add(now.points, { [key]: then.points[key], duration: 650, ease: "out(3)" }, at + 150 + i * 80));
    // One category after another. A correction to a board already seen lands all at once.
    if (arriving) at += 150 + scoring.length * 80 + 650 + 200;
  }

  if (!arriving) at += 150 + teams.length * 80 + 650;

  const moving = teams.filter(({ now, then }) => now.place !== then.place);
  if (moving.length) {
    at += 350;
    for (const { now, then } of moving) {
      timeline.add(now, { place: then.place, duration: 1300, ease: "inOut(4)" }, at);
      if (then.place < now.place) timeline.add(now, { lift: [{ to: 1, duration: 350, ease: "out(3)" }, { to: 0, duration: 350, delay: 600, ease: "in(3)" }] }, at);
    }
    at += 650;
  }
  timeline.call(() => { for (const { now, then } of teams) now.rank = then.rank; }, at);
  timeline.add({ duration: moving.length ? 700 : 200 }, at);

  return () => {
    timeline.cancel();
    for (const cleanup of cleanups) cleanup?.();
  };
}

const INKS = ["--lager", "--cherry", "--sky", "--bottle", "--paper"];

/** Confetti punched from the category mats: square dots, thrown up from the strip that has just come out on top. */
function burst(board: HTMLElement, from: HTMLElement, count: number) {
  const canvas = board.querySelector("canvas");
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  const area = canvas.getBoundingClientRect();
  const strip = from.getBoundingClientRect();
  const dot = Math.max(3, Math.round(area.width / 200));
  canvas.width = Math.ceil(area.width / dot);
  canvas.height = Math.ceil(area.height / dot);
  const colours = getComputedStyle(board);
  const inks = INKS.map((ink) => colours.getPropertyValue(ink));
  const origin = { x: (strip.left - area.left) / dot, width: strip.width / dot, y: (strip.top + strip.height / 2 - area.top) / dot };
  const bits = Array.from({ length: count }, (_, i) => ({
    x: origin.x + Math.random() * origin.width,
    y: origin.y,
    across: (Math.random() - 0.5) * canvas.width * 0.35,
    up: canvas.height * (0.3 + Math.random() * 0.75),
    size: 1 + (i % 3),
    ink: inks[i % inks.length],
  }));
  const flight = { t: 0 };
  const seconds = 2.6;
  const animation = animate(flight, {
    t: seconds,
    duration: seconds * 1000,
    ease: "linear",
    onUpdate: () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const bit of bits) {
        const x = bit.x + bit.across * flight.t;
        const y = bit.y - bit.up * flight.t + canvas.height * 0.75 * flight.t ** 2;
        context.fillStyle = bit.ink;
        context.fillRect(Math.round(x), Math.round(y), bit.size, bit.size);
      }
    },
    onComplete: () => context.clearRect(0, 0, canvas.width, canvas.height),
  });
  return () => {
    animation.cancel();
    context.clearRect(0, 0, canvas.width, canvas.height);
  };
}

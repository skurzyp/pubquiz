// Motion for the printed look: things arrive dot by dot and in steps, and beer mats are thrown like cardboard.
// Everything here animates from a pose towards what the stylesheet says, so a finished animation leaves nothing behind.
import { animate, steps, utils, type AnimationParams, type TargetsParam } from "animejs";

/** The stylesheet's reduced motion rule can't reach scripted motion, so every script asks here. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays once and leaves no inline styles. Returns the cleanup for an effect or a ref. */
export function play(targets: TargetsParam | null, params: AnimationParams) {
  if (!targets || reducedMotion()) return;
  const animation = animate(targets, { ...params, onComplete: utils.cleanInlineStyles });
  return () => void animation.revert();
}

/**
 * Server HTML is on screen before any script runs, so a CSS animation holds the first pose for a moment
 * instead of the final one flashing by. True if `held` is still in that pose; marking `scope` ends the hold.
 * Without scripting there is no hold, and if the script never arrives the animation simply runs out.
 */
export function takeHold(held: Element, scope: HTMLElement) {
  const holding = held.getAnimations().length > 0;
  scope.dataset.moved = "";
  return holding;
}

/** A callback ref that plays when its element appears. Declare these outside components, or they replay. */
const onArrival = (params: AnimationParams) => (element: Element | null) => play(element, params);

/** A menu printing downwards from its button. */
export const printDown = onArrival({ clipPath: { from: "inset(0% 0% 100% 0%)", to: "inset(0% 0% 0% 0%)" }, duration: 140, ease: steps(5) });
/** The bar of requests coming up from the bottom edge. */
export const printUp = onArrival({ clipPath: { from: "inset(100% 0% 0% 0%)", to: "inset(0% 0% 0% 0%)" }, duration: 180, ease: steps(6) });
/** A category's big mat, rolled onto its slide from the right. */
export const rollMat = onArrival({ x: { from: "75%", to: "0%" }, rotate: { from: 160, to: 0 }, delay: 80, duration: 800, ease: "out(4)" });

export const unfold: AnimationParams = { clipPath: { from: "inset(0% 0% 100% 0%)", to: "inset(0% 0% 0% 0%)" }, duration: 200, ease: steps(6) };
/** An answer printed left to right. The bleed keeps accents and descenders whole. */
export const printAcross: AnimationParams = { clipPath: { from: "inset(-20% 100% -20% -5%)", to: "inset(-20% -5% -20% -5%)" }, duration: 240, ease: steps(8) };
/** One beat of the clock's last seconds. */
export const thump: AnimationParams = { scale: { from: 1.25, to: 1 }, duration: 220, ease: steps(3) };

/** A small mat tossed into its place. */
export const toss: AnimationParams = { y: { from: -18, to: 0 }, rotate: { from: -40, to: 0 }, scale: { from: 1.2, to: 1 }, duration: 240, ease: "out(3)" };
/** The mats of the featured quiz landing one after another. home.module.css holds the same first pose. */
export const landing: AnimationParams = {
  x: { from: -28, to: 0 },
  y: { from: -34, to: 0 },
  rotate: { from: -50, to: 0 },
  scale: { from: 1.15, to: 1 },
  // Capped, so that a long evening doesn't take longer to set the table.
  delay: (_: unknown, i = 0) => 150 + Math.min(i, 5) * 70,
  duration: 420,
  ease: "out(4)",
};

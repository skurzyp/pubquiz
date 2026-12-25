import { useLayoutEffect, useRef } from "react";
import { play, printAcross } from "./motion";

/** Prints what a step forward has just uncovered. Stepping back, or arriving already there, shows it as it is. */
export function useReveal(step: number, target: () => Element | null) {
  const before = useRef(step);
  useLayoutEffect(() => {
    const forward = step > before.current;
    before.current = step;
    if (forward) return play(target(), printAcross);
    // The target is looked up when the step changes, and only then.
  }, [step]);
}

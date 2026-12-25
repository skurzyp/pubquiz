"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { fizz, pourTo } from "@/components/motion/beer";
import { reducedMotion, takeHold } from "@/components/motion/motion";
import styles from "./Pint.module.css";

/**
 * The dithered pint on its mat. `full` is how much of it has been poured, from 0 to 1, and a change of it is
 * poured too. `pour` also fills the glass when it first appears; `bubbles` is how many rise in it.
 */
export function Pint({ full = 1, pour = false, bubbles = 0, className = "" }: { full?: number; pour?: boolean; bubbles?: number; className?: string }) {
  const beer = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** What the glass shows right now, which lags behind `full` while pouring. */
  const level = useRef<number>(null);

  useLayoutEffect(() => {
    const element = beer.current!;
    const first = level.current === null;
    if (first) level.current = takeHold(element, element) && pour ? 0 : full;
    const shown = level as { current: number };
    if (shown.current === full || reducedMotion()) {
      shown.current = full;
      element.style.removeProperty("--full");
      return;
    }
    return pourTo(element, shown, full, shown.current === 0 ? 1200 : 800);
  }, [full, pour]);

  useEffect(() => {
    if (!bubbles || reducedMotion()) return;
    return fizz(canvas.current!, bubbles, () => level.current ?? 1);
  }, [bubbles]);

  return (
    <span className={`${styles.pint} ${className}`} style={{ "--full": full } as CSSProperties} aria-hidden="true">
      <span ref={beer} className={`${styles.beer} ${pour ? styles.pour : ""}`} />
      {bubbles > 0 && <canvas ref={canvas} className={styles.fizz} width={128} height={160} />}
    </span>
  );
}

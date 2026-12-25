// What moves inside the pint. All measures are dots of the 128 by 160 drawing.
import { animate, createTimer, steps } from "animejs";

/** Rows of the drawing that pouring covers: from the foot of the glass to the top. */
const ROWS = 142;

/** Raises or lowers the beer from `level.current`, which keeps its place if this is interrupted. */
export function pourTo(beer: HTMLElement, level: { current: number }, full: number, duration: number) {
  // Whole dots only, so that the surface never lands between two.
  const show = () => beer.style.setProperty("--full", String(Math.round(level.current * ROWS) / ROWS));
  show();
  const animation = animate(level, {
    current: full,
    duration,
    ease: steps(24),
    onUpdate: show,
    onComplete: () => beer.style.removeProperty("--full"),
  });
  return () => void animation.cancel();
}

/** Under the foam, and the foot of the beer. */
const [TOP, FOOT] = [64, 136];

/** A few bubbles rising in the beer, ten times a second, and only while the glass can be seen. */
export function fizz(canvas: HTMLCanvasElement, count: number, level: () => number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const bubbles = Array.from({ length: count }, (_, i) => ({
    across: Math.random(),
    y: FOOT - Math.random() * (FOOT - TOP),
    rise: 1 + (i % 2),
    size: i % 3 === 0 ? 2 : 1,
  }));
  const timer = createTimer({
    frameRate: 10,
    onUpdate: () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#fff";
      const surface = Math.max(TOP, (1 - level()) * ROWS + 3);
      for (const bubble of bubbles) {
        bubble.y -= bubble.rise;
        if (bubble.y < surface) {
          bubble.y = FOOT;
          bubble.across = Math.random();
        }
        if (bubble.y < surface) continue;
        // The glass narrows towards its foot.
        const inset = (FOOT - bubble.y) * 0.14;
        context.fillRect(Math.round(40 - inset + bubble.across * (46 + inset * 2)), Math.round(bubble.y), bubble.size, bubble.size);
      }
    },
  });
  const seen = new IntersectionObserver(([entry]) => void (entry.isIntersecting ? timer.resume() : timer.pause()));
  seen.observe(canvas);
  return () => {
    seen.disconnect();
    timer.cancel();
    context.clearRect(0, 0, canvas.width, canvas.height);
  };
}

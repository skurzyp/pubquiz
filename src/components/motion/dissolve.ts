import { animate, steps } from "animejs";
import { useLayoutEffect, useRef } from "react";
import { bayer } from "./bayer";
import { reducedMotion } from "./motion";

/** Changes closer together than this are a held or hammered key: cut, rather than flash. */
const HURRIED = 150;

/**
 * The change from one slide to the next, as an ordered dither. The new slide is already there; a canvas of
 * coarse dots in the old slide's ground covers it and breaks up, from the side the new slide comes from.
 */
export function useDissolve(slide: number | null) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ slide: number; ground: string; at: number }>(null);

  useLayoutEffect(() => {
    // Null until the remembered position is read: going there is not a change of slide.
    if (slide === null) return;
    const from = last.current;
    const at = performance.now();
    last.current = { slide, ground: getComputedStyle(stage.current!.firstElementChild!).backgroundColor, at };
    if (!from || from.slide === slide || at - from.at < HURRIED || reducedMotion()) return;
    return dissolve(canvas.current!, from.ground, slide > from.slide);
  }, [slide]);

  return { stage, canvas };
}

function dissolve(canvas: HTMLCanvasElement, colour: string, forward: boolean) {
  const context = canvas.getContext("2d");
  const { clientWidth, clientHeight } = canvas.parentElement!;
  if (!context) return;
  const cell = Math.max(4, Math.ceil(clientWidth / 240));
  const width = Math.ceil(clientWidth / cell);
  const height = Math.ceil(clientHeight / cell);
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width * cell}px`;
  canvas.style.height = `${height * cell}px`;
  // A computed colour, so "rgb(r, g, b)".
  const [r, g, b] = colour.match(/\d+/g)!.map(Number);
  const image = context.createImageData(width, height);
  for (let i = 0; i < image.data.length; i += 4) image.data.set([r, g, b, 255], i);
  context.putImageData(image, 0, 0);
  canvas.hidden = false;

  const state = { done: 0 };
  const animation = animate(state, {
    done: 1,
    duration: 420,
    ease: steps(14),
    onUpdate: () => {
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const along = forward ? 1 - x / width : x / width;
          image.data[(y * width + x) * 4 + 3] = state.done * 2 > along + bayer(x, y) ? 0 : 255;
        }
      context.putImageData(image, 0, 0);
    },
    onComplete: () => {
      canvas.hidden = true;
    },
  });
  return () => {
    animation.cancel();
    canvas.hidden = true;
  };
}

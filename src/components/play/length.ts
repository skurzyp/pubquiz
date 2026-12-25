/** How much room a question needs on its slide. slides.module.css has a size and a layout for each. */
export const LENGTHS = ["short", "medium", "long", "huge"] as const;
export type Length = (typeof LENGTHS)[number];

/** `limits` are the most characters of the first three lengths; every language has its own, in strings.ts. */
export function lengthOf(text: string, limits: readonly [number, number, number]): Length {
  const step = limits.findIndex((limit) => text.length <= limit);
  return LENGTHS[step < 0 ? limits.length : step];
}

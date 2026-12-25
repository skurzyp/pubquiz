/**
 * Each category owns one mat colour, in the admin UI, on slides and on answer cards.
 * `shade` is dithered into the ground and `textShade` into the text colour where it fills a mat; words stay readable on both.
 */
export const MATS = [
  { ground: "var(--lager)", shade: "var(--lager-shade)", text: "var(--ink)", textShade: "var(--ink-shade)" },
  { ground: "var(--cherry)", shade: "var(--cherry-shade)", text: "var(--paper)", textShade: "#f7c9d2" },
  { ground: "var(--sky)", shade: "var(--sky-shade)", text: "var(--ink)", textShade: "var(--ink-shade)" },
  { ground: "var(--bottle)", shade: "var(--bottle-shade)", text: "var(--paper)", textShade: "#b9e3d6" },
] as const;

export const matFor = (categoryIndex: number) => MATS[categoryIndex % MATS.length];

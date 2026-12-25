/** Each category owns one mat colour, in the admin UI, on slides and on answer cards. */
export const MATS = [
  { ground: "var(--lager)", text: "var(--ink)" },
  { ground: "var(--cherry)", text: "var(--paper)" },
  { ground: "var(--sky)", text: "var(--ink)" },
  { ground: "var(--bottle)", text: "var(--paper)" },
] as const;

export const matFor = (categoryIndex: number) => MATS[categoryIndex % MATS.length];

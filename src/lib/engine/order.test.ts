import { describe, expect, it } from "vitest";
import { roundsOf } from "@/lib/deck";
import type { CategoryKind } from "@/lib/types";
import { arrange } from "./order";

const make = (text: number, music: number, film: number) =>
  (["text", "music", "film"] as CategoryKind[]).flatMap((kind, k) =>
    Array.from({ length: [text, music, film][k] }, (_, i) => ({ kind, id: `${kind}${i}` })),
  );

describe("arrange", () => {
  it("keeps every category exactly once, for every mix", () => {
    for (let text = 0; text <= 12; text++)
      for (let music = 0; music + text <= 12; music++)
        for (let film = 0; film + music + text <= 12; film++) {
          const input = make(text, music, film);
          const output = arrange(input);
          expect(output.map((c) => c.id).sort()).toEqual(input.map((c) => c.id).sort());
        }
  });

  it("spreads interactive categories over the rounds", () => {
    const rounds = roundsOf(arrange(make(5, 2, 2))).map((r) => r.map((c) => c.kind));
    expect(rounds.map((r) => r.filter((k) => k !== "text").length).sort()).toEqual([1, 1, 2]);
    const two = roundsOf(arrange(make(4, 1, 1)));
    expect(two.map((r) => r[1].kind).sort()).toEqual(["film", "music"]);
  });

  it("handles a short last round", () => {
    const rounds = roundsOf(arrange(make(2, 1, 1)));
    expect(rounds.map((r) => r.filter((c) => c.kind !== "text").length)).toEqual([1, 1]);
  });
});

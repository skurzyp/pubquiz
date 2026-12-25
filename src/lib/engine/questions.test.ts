import { afterEach, describe, expect, it, vi } from "vitest";
import type { Setup } from "@/lib/types";
import { ask } from "./claude";
import { finish, type Draft } from "./questions";

vi.mock("./claude", () => ({ ask: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
});

const draft: Draft = {
  prompt: "Co robi bohater?",
  answer: "Skacze",
  accept: [],
  funFact: "f",
  clip: {
    type: "scene", originalTitle: "Jurassic Park", localTitle: "Park Jurajski", year: 1993, scene: "s",
    composer: "John Williams", track: "Theme from Jurassic Park",
  },
};

describe("finish", () => {
  it("turns a scene with no playable video into a soundtrack question", async () => {
    vi.mocked(ask)
      .mockResolvedValueOnce({ results: [] })
      .mockResolvedValueOnce({ scenes: [{ index: 0, candidates: [{ url: "https://youtu.be/dQw4w9WgXcQ", startSec: 5, endSec: 35 }] }] });
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("oembed")
        ? new Response("", { status: 404 })
        : Response.json({
            results: [{ artistName: "John Williams", trackName: "Theme From Jurassic Park", previewUrl: "https://x/p.m4a" }],
          }),
    );
    const [question] = await finish(
      { setup: { language: "pl", ageFrom: 20, ageTo: 30, difficulty: "easy" } as Setup, signal: new AbortController().signal },
      { kind: "film", title: "t", blurb: "b" },
      [{ draft, replaceable: true }],
      { stage: async () => {} },
    );
    expect(question).toMatchObject({
      prompt: "Z jakiego filmu pochodzi ta muzyka?",
      answer: "Park Jurajski",
      accept: ["Jurassic Park"],
      media: { provider: "itunes", audioUrl: "https://x/p.m4a" },
    });
  });

  const film = (originalTitle: string, type: "scene" | "soundtrack"): Draft => ({
    prompt: "Z jakiego filmu pochodzi ta muzyka?", answer: originalTitle, accept: [], funFact: "f",
    clip: { type, originalTitle, localTitle: originalTitle, year: 1990, scene: "s", composer: "C", track: "T" },
  });
  const run = (items: Parameters<typeof finish>[2], taken: string[] = []) =>
    finish(
      { setup: { language: "pl", ageFrom: 20, ageTo: 30, difficulty: "easy" } as Setup, signal: new AbortController().signal },
      { kind: "film", title: "t", blurb: "b" },
      items,
      { taken, stage: async () => {} },
    );
  const scene = (index: number) => ({ scenes: [{ index, candidates: [{ url: "https://youtu.be/dQw4w9WgXcQ", startSec: 5, endSec: 35 }] }] });
  const web = (videoTitle: string) =>
    vi.stubGlobal("fetch", async (url: string) => Response.json(url.includes("oembed") ? { title: videoTitle } : { results: [] }));

  it("falls back to a scene when a film's music isn't available", async () => {
    web("Vabank - scena");
    vi.mocked(ask).mockResolvedValueOnce({ results: [] }).mockResolvedValueOnce(scene(0));
    const [question] = await run([{ draft: film("Vabank", "soundtrack"), replaceable: false, fixedAnswer: true }]);
    expect(question).toMatchObject({ prompt: "Z jakiego filmu pochodzi ta scena?", answer: "Vabank", media: { videoId: "dQw4w9WgXcQ" } });
  });

  it("never replaces a clipless question with an answer used elsewhere in the quiz", async () => {
    web("Shrek - swamp scene");
    vi.mocked(ask)
      .mockResolvedValueOnce({ results: [] })
      .mockResolvedValueOnce({ scenes: [] })
      .mockResolvedValueOnce({ questions: [film("Shrek", "scene")] })
      .mockResolvedValueOnce({ results: [] })
      .mockResolvedValueOnce(scene(0));
    const [question] = await run([{ draft: film("Vabank", "scene"), replaceable: true }], ["Shrek"]);
    expect(question).toMatchObject({ answer: "Vabank", media: null });
  });
});

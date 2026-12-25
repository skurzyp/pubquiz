import { describe, expect, it } from "vitest";
import { isSceneOf, pickTrack, youtubeId, type Track } from "./media";

const track = (artistName: string, trackName: string, more: Partial<Track> = {}): Track => ({
  artistName,
  trackName,
  previewUrl: `https://example.com/${encodeURIComponent(artistName + trackName + (more.collectionName ?? ""))}`,
  releaseDate: "2000-01-01",
  ...more,
});
const queen = { artist: "Queen", title: "Don't Stop Me Now" };

describe("pickTrack", () => {
  it("prefers the studio original over live, remix and imitations", () => {
    const original = track("Queen", "Don't Stop Me Now - Remastered 2011", { releaseDate: "1978-11-10", collectionName: "Jazz" });
    const results = [
      track("Queen", "Don't Stop Me Now (Live)"),
      track("Queen", "Don't Stop Me Now", { collectionName: "Live Killers" }),
      track("Queen", "Don't Stop Me Now (David Guetta Remix)"),
      track("Queen", "Don't Stop Me Now (DJ Ross Extended Rmx)", { releaseDate: "1970-01-01" }),
      track("Karaoke Stars", "Don't Stop Me Now (Originally Performed by Queen)"),
      track("Queen Tribute Band", "Don't Stop Me Now"),
      track("Queen", "Don't Stop Me Now (Single Edit)", { releaseDate: "1977-01-01" }),
      original,
    ];
    expect(pickTrack(results, queen)).toBe(original);
    expect(pickTrack(results.slice(0, 6), queen)).toBeNull();
  });

  it("spots a mix behind a guest and a re-recording marked by its year", () => {
    const mix = track("Avicii", "Levels (feat. Cazzette) [Cazzette's NYC Mode Radio Mix]");
    const original = track("Avicii", "Levels");
    expect(pickTrack([mix], { artist: "Avicii", title: "Levels" })).toBeNull();
    expect(pickTrack([mix, original], { artist: "Avicii", title: "Levels" })).toBe(original);
    expect(pickTrack([track("Kleks", "Witajcie w Naszej Bajce 2023")], { artist: "Kleks", title: "Witajcie w naszej bajce" })).toBeNull();
    const remaster = track("Queen", "Don't Stop Me Now (2011 Remaster)");
    expect(pickTrack([remaster], queen)).toBe(remaster);
  });

  it("needs both artist and title to match", () => {
    expect(pickTrack([track("Queen", "Bohemian Rhapsody"), track("McFly", "Don't Stop Me Now")], queen)).toBeNull();
    expect(pickTrack([track("Queens of the Stone Age", "Don't Stop Me Now")], queen)).toBeNull();
  });

  it("ignores diacritics, case and featured artists", () => {
    const polish = track("Dawid Podsiadlo", "MAŁOMIASTECZKOWY");
    expect(pickTrack([polish], { artist: "Dawid Podsiadło", title: "Małomiasteczkowy" })).toBe(polish);
    const feat = track("Mark Ronson", "Uptown Funk (feat. Bruno Mars)");
    expect(pickTrack([feat], { artist: "Mark Ronson feat. Bruno Mars", title: "Uptown Funk" })).toBe(feat);
  });

  it("doesn't mistake a title containing 'live' for a live take", () => {
    const bond = track("Wings", "Live and Let Die");
    expect(pickTrack([bond], { artist: "Wings", title: "Live and Let Die" })).toBe(bond);
  });

  it("finds a theme on the film's album", () => {
    const theme = track("London Symphony Orchestra", "Main Title", { collectionName: "Star Wars: A New Hope (Soundtrack)" });
    expect(pickTrack([theme], { artist: "John Williams", title: "Main Title", film: "Star Wars" })).toBe(theme);
  });
});

describe("youtubeId", () => {
  const id = "dQw4w9WgXcQ";
  it.each([
    `https://www.youtube.com/watch?v=${id}&t=30`,
    `https://youtu.be/${id}?si=abc`,
    `youtube.com/shorts/${id}`,
    `https://m.youtube.com/embed/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ])("reads %s", (url) => expect(youtubeId(url)).toBe(id));

  it.each(["https://vimeo.com/123", `https://evil.com/watch?v=${id}`, "https://www.youtube.com/watch?v=short", "nonsense", ""])(
    "rejects %s",
    (url) => expect(youtubeId(url)).toBeNull(),
  );
});

describe("isSceneOf", () => {
  it("wants the film in the title and no trailers", () => {
    const film = ["The Lord of the Rings: The Fellowship of the Ring"];
    expect(isSceneOf("The Lord of the Rings - You Shall Not Pass (HD)", film)).toBe(true);
    expect(isSceneOf("The Lord of the Rings Official Trailer", film)).toBe(false);
    expect(isSceneOf("Funny cats", film)).toBe(false);
  });
});

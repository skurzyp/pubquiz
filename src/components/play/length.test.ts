import { describe, expect, it } from "vitest";
import { lengthOf } from "./length";
import { stringsFor } from "./strings";

describe("lengthOf", () => {
  const limits = [10, 20, 30] as const;
  it("counts a text of exactly the limit as the shorter length", () => {
    expect([10, 11, 20, 21, 30, 31].map((n) => lengthOf("a".repeat(n), limits))).toEqual(["short", "medium", "medium", "long", "long", "huge"]);
  });

  it("makes room sooner in Polish, whose words are longer and break worse", () => {
    const text = "a".repeat(165);
    expect(lengthOf(text, stringsFor("en").promptLimits)).toBe("medium");
    expect(lengthOf(text, stringsFor("pl").promptLimits)).toBe("long");
  });
});

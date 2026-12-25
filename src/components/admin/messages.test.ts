import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { polishMessage } from "./messages";

const sources = ["src/app/api", "src/lib", "src/components/admin"].flatMap((dir) =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => readFileSync(`${dir}/${file}`, "utf8")),
);

// Plain sentences only; the ones with values in them are covered below.
const CALLS = [
  /(?:failure\(\d+,|new Error\(|new ClaudeUnavailable\(|startProgress\(job,|showSteps\(job,|markGenerating\(id,|refusal =|message:)\s*"([^"]+)"/g,
  /const (?:STOPPED|INTERRUPTED|QUIZ_CHANGED|TOO_MANY_POINTS|TOO_MANY_TEAMS|ONLY_AT_HOME) = "([^"]+)"/g,
];
// Bugs rather than messages for the host.
const INTERNAL = ["Quiz disappeared", "Invalid quiz id"];
const isInternal = (sentence: string) => INTERNAL.includes(sentence) || sentence.startsWith("There is nowhere to keep quizzes");

describe("polishMessage", () => {
  const sentences = [...new Set(sources.flatMap((s) => CALLS.flatMap((call) => [...s.matchAll(call)].map((m) => m[1]))))].filter((s) => !isInternal(s));

  it("finds the server's messages", () => expect(sentences.length).toBeGreaterThan(20));
  it.each(sentences)("translates: %s", (sentence) => expect(polishMessage(sentence)).not.toBe(sentence));

  it("translates messages with values in them", () => {
    expect(polishMessage("The request didn't work (error 500). Try again.")).toContain("(błąd 500)");
    expect(polishMessage('"Mapy" failed twice: Claude took too long to answer.')).toBe("„Mapy”: dwie nieudane próby. Claude zbyt długo nie odpowiadał.");
    expect(polishMessage("Claude couldn't finish the work (no result).")).toBe("Claude nie dokończył pracy (no result).");
  });

  it("leaves unknown text alone", () => expect(polishMessage("toString")).toBe("toString"));
});

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createQuiz, getQuiz, updateQuiz } from "@/lib/store";
import type { Quiz } from "@/lib/types";
import { PATCH } from "./route";

vi.mock("server-only", () => ({}));
beforeAll(() => vi.stubEnv("QUIZ_DATA_DIR", mkdtempSync(path.join(tmpdir(), "quiz-route-"))));

const patch = (id: string, body: unknown) =>
  PATCH(new Request("http://app.test", { method: "PATCH", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });

describe("editing a quiz", () => {
  it("is refused when it builds on an older version", async () => {
    const opened = { id: "one", createdAt: "2026-01-01", updatedAt: "2026-01-01", status: "review", setup: { title: "Old" }, categories: [{ id: "c" }] } as unknown as Quiz;
    await createQuiz(opened);
    const newer = await updateQuiz("one", (q) => ({ ...q, pass: 2 }));

    const refused = await patch("one", { title: "Mine", basedOn: opened.updatedAt });
    expect(refused.status).toBe(412);
    expect(await getQuiz("one")).toEqual(newer);

    const saved = await patch("one", { title: "Mine", basedOn: newer!.updatedAt });
    expect(saved.status).toBe(200);
    expect(await getQuiz("one")).toMatchObject({ pass: 2, setup: { title: "Mine" } });
  });

  it("needs to say what it builds on", async () => expect((await patch("one", { title: "Mine" })).status).toBe(400));
});

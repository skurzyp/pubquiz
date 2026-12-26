import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isPassword, mayEnter, needsPassword, returnPath, session } from "./password";

beforeEach(() => {
  for (const name of ["QUIZ_PASSWORD", "VERCEL", "VERCEL_ENV"]) vi.stubEnv(name, "");
});
afterEach(() => vi.unstubAllEnvs());

describe("the password", () => {
  it("isn't needed at home unless one is set", () => {
    expect(mayEnter(undefined)).toBe(true);
    expect(needsPassword()).toBe(false);
    vi.stubEnv("QUIZ_PASSWORD", "lager");
    expect(mayEnter(undefined)).toBe(false);
  });

  it("lets in only a session made with it", () => {
    vi.stubEnv("QUIZ_PASSWORD", "stout");
    const old = session()!;
    expect(mayEnter(old)).toBe(true);
    expect(old).not.toContain("stout");
    vi.stubEnv("QUIZ_PASSWORD", "lager");
    for (const cookie of [undefined, "", "lager", old]) expect(mayEnter(cookie)).toBe(false);
  });

  it("is compared exactly", () => {
    vi.stubEnv("QUIZ_PASSWORD", "żółty lager");
    expect(isPassword("żółty lager")).toBe(true);
    for (const attempt of ["", "żółty", "żółty lager ", "Żółty lager"]) expect(isPassword(attempt)).toBe(false);
  });

  it("keeps everyone out on Vercel until it is set", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(mayEnter(undefined)).toBe(false);
    expect(mayEnter("")).toBe(false);
    expect(isPassword("")).toBe(false);
  });
});

describe("returnPath", () => {
  it.each(["/", "/quiz/abc/play", "/new?from=abc"])("goes back to %s", (path) => expect(returnPath(path)).toBe(path));
  it.each([undefined, "", "quiz", "//evil.test", "/\\evil.test", "/.//evil.test", "/\t/evil.test", "https://evil.test/", "javascript:alert(1)", "/login", "/login?to=/new"])(
    "goes home instead of to %s",
    (path) => expect(returnPath(path)).toBe("/"),
  );
});

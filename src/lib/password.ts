import { createHmac, timingSafeEqual } from "node:crypto";
import { isHosted } from "./hosting";

/** One password for everyone who runs quizzes. The session is a code made from it, so a new password ends all sessions. */

export const SESSION_COOKIE = "pubquiz-session";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;

const sign = (password: string) => createHmac("sha256", password).update("pubquiz session").digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** On Vercel always: without a password there, nobody gets in. */
export const needsPassword = () => Boolean(process.env.QUIZ_PASSWORD) || isHosted();

/** The cookie value for someone who gave the password, or null when none is set. */
export const session = () => (process.env.QUIZ_PASSWORD ? sign(process.env.QUIZ_PASSWORD) : null);

export function isPassword(attempt: string): boolean {
  const expected = session();
  return expected !== null && attempt !== "" && same(sign(attempt), expected);
}

export function mayEnter(cookie: string | undefined): boolean {
  if (!needsPassword()) return true;
  const expected = session();
  // Hex only, so that comparing lengths also compares bytes.
  return expected !== null && cookie !== undefined && /^[0-9a-f]+$/.test(cookie) && same(cookie, expected);
}

/** Where to go after logging in: a path in this app, whatever the link said. */
export function returnPath(to: string | undefined): string {
  if (!to?.startsWith("/")) return "/";
  const base = "http://app.invalid";
  const url = URL.parse(to, base);
  if (!url || url.origin !== base || url.pathname.startsWith("//") || url.pathname === "/login") return "/";
  return url.pathname + url.search;
}

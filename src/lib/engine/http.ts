import { ONLY_AT_HOME } from "@/lib/hosting";

export type Context = { params: Promise<{ id: string }> };

export const failure = (status: number, error: string) => Response.json({ error }, { status });
export const notFound = () => failure(404, "This quiz doesn't exist.");
export const busy = () => failure(409, "The agent is already working on this quiz.");
export const onlyAtHome = () => failure(409, ONLY_AT_HOME);
export const loggedOut = () => failure(401, "You're logged out. Reload the page to log in again.");

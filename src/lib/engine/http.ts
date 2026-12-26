import { isHosted, ONLY_AT_HOME } from "@/lib/hosting";

export type Context = { params: Promise<{ id: string }> };

export const failure = (status: number, error: string) => Response.json({ error }, { status });
export const notFound = () => failure(404, "This quiz doesn't exist.");
export const busy = () => failure(409, "The agent is already working on this quiz.");
export const outdated = () => failure(412, "This quiz was changed somewhere else in the meantime, so your change wasn't saved. You now see the newer version. Make your change again.");
export const loggedOut = () => failure(401, "You're logged out. Reload the page to log in again.");

/** For routes that put the agent to work or stop it. */
export const atHomeOnly =
  <Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) =>
  async (...args: Args): Promise<Response> =>
    isHosted() ? failure(409, ONLY_AT_HOME) : handler(...args);

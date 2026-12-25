export type Context = { params: Promise<{ id: string }> };

export const failure = (status: number, error: string) => Response.json({ error }, { status });
export const notFound = () => failure(404, "This quiz doesn't exist.");
export const busy = () => failure(409, "The agent is already working on this quiz.");

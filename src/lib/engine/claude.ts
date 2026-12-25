import { z } from "zod";

/** The only place that talks to Claude, always on the owner's local subscription login. */

/** A failure that another attempt won't fix, worded for the host. */
export class ClaudeUnavailable extends Error {}

export interface Ask<T extends z.ZodType> {
  role: "writer" | "checker";
  system: string;
  prompt: string;
  schema: T;
  /** Lets the call use WebSearch. */
  search?: boolean;
  signal: AbortSignal;
}

const CALL_TIMEOUT_MS = 12 * 60_000;

function subscriptionEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  // Any of these would switch the CLI to API billing, or make it think it is nested in another session.
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  delete env.CLAUDECODE;
  return env;
}

export function explain(code: string, detail = ""): Error {
  const text = `${code} ${detail}`;
  if (/authentication|oauth|not logged in|\/login|\b401\b|account_on_hold|verification_required/i.test(text))
    return new ClaudeUnavailable("Claude isn't signed in on this computer. Open a terminal, run `claude`, log in with your subscription, then try again.");
  if (/rate.?limit|usage limit|hit your limit|\b429\b|billing/i.test(text))
    return new ClaudeUnavailable("Your Claude subscription has hit its usage limit. Wait until it resets (run `claude` and type /usage to see when), then try again.");
  if (/model_not_found/i.test(text))
    return new ClaudeUnavailable("Your Claude account can't use the chosen model. Check QUIZ_WRITER_MODEL and QUIZ_CHECKER_MODEL.");
  if (/overloaded|server_error/i.test(text)) return new Error("Claude is overloaded right now. Try again in a few minutes.");
  return new Error(`Claude couldn't finish the work (${(detail || code).slice(0, 200)}).`);
}

export async function ask<T extends z.ZodType>({ role, system, prompt, schema, search, signal }: Ask<T>): Promise<z.infer<T>> {
  signal.throwIfAborted();
  const { query } = await import("@anthropic-ai/claude-agent-sdk");
  const abortController = new AbortController();
  const stop = () => abortController.abort();
  signal.addEventListener("abort", stop, { once: true });
  const timeout = setTimeout(stop, CALL_TIMEOUT_MS);
  const tools = search ? ["WebSearch"] : [];
  let code = "";
  const started = Date.now();

  try {
    const messages = query({
      prompt,
      options: {
        model: role === "writer" ? (process.env.QUIZ_WRITER_MODEL ?? "claude-opus-5-6") : (process.env.QUIZ_CHECKER_MODEL ?? "claude-sonnet-5-6"),
        effort: "medium",
        env: subscriptionEnv(),
        systemPrompt: system,
        tools,
        allowedTools: tools,
        settingSources: [],
        strictMcpConfig: true,
        persistSession: false,
        maxTurns: search ? 40 : 8,
        outputFormat: { type: "json_schema", schema: z.toJSONSchema(schema, { target: "draft-7" }) as Record<string, unknown> },
        abortController,
      },
    });
    for await (const message of messages) {
      if (message.type === "assistant" && message.error) code = message.error;
      if (message.type === "rate_limit_event" && message.rate_limit_info.status === "rejected") code = "rate_limit";
      if (message.type !== "result") continue;
      console.info(`[claude] ${role}${search ? "+search" : ""} ${message.subtype} in ${Math.round((Date.now() - started) / 1000)}s`);
      if (message.subtype === "success" && !message.is_error && message.structured_output !== undefined)
        return schema.parse(message.structured_output);
      const detail = message.subtype === "success" ? message.result : [message.subtype, ...message.errors].join(" ");
      throw explain(code, detail);
    }
    throw explain(code || "no result");
  } catch (error) {
    signal.throwIfAborted();
    if (abortController.signal.aborted) throw new Error("Claude took too long to answer.");
    if (error instanceof ClaudeUnavailable || error instanceof z.ZodError) throw error;
    throw explain(code, error instanceof Error ? error.message : String(error));
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", stop);
  }
}

import "server-only";
import { Redis } from "@upstash/redis";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isHosted } from "./hosting";

/** Where quizzes are kept, as JSON text by id. Only the store uses this. */
interface Shelf {
  read(id: string): Promise<string | null>;
  readAll(): Promise<string[]>;
  write(id: string, text: string): Promise<void>;
  /** Writes only if `before` is still what is saved. False when someone else was first. */
  replace(id: string, before: string, text: string): Promise<boolean>;
  remove(id: string): Promise<void>;
}

const dir = () => path.resolve(/*turbopackIgnore: true*/ process.env.QUIZ_DATA_DIR ?? path.join(process.cwd(), "data", "quizzes"));
const fileFor = (id: string) => path.join(dir(), `${id}.json`);

/** One file per quiz. Used by a single server process, whose updates the store already runs one at a time. */
const files: Shelf = {
  async read(id) {
    try {
      return await readFile(fileFor(id), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
  async readAll() {
    const names = await readdir(dir()).catch(() => [] as string[]);
    const texts = await Promise.all(names.filter((name) => name.endsWith(".json")).map((name) => files.read(name.slice(0, -5))));
    return texts.filter((text) => text !== null);
  },
  async write(id, text) {
    await mkdir(dir(), { recursive: true });
    const temporary = `${fileFor(id)}.${crypto.randomUUID()}.tmp`;
    await writeFile(temporary, text);
    await rename(temporary, fileFor(id));
  },
  async replace(id, _, text) {
    await files.write(id, text);
    return true;
  },
  remove: (id) => rm(fileFor(id), { force: true }),
};

/** The one hash that holds all quizzes. scripts/upload-quizzes.mjs writes to it as well. */
const KEY = "quizzes";
/** The client sends a command again when the answer got lost. Then the new text is already there, and that is a success. */
const REPLACE = `
local saved = redis.call("HGET", KEYS[1], ARGV[1])
if saved == ARGV[3] then return 1 end
if saved ~= ARGV[2] then return 0 end
redis.call("HSET", KEYS[1], ARGV[1], ARGV[3])
return 1`;

function database(url: string, token: string): Shelf {
  // The exact text is needed to notice changes by others, so the client must not parse it.
  const redis = new Redis({ url, token, automaticDeserialization: false });
  return {
    read: (id) => redis.hget<string>(KEY, id),
    readAll: () => redis.hvals(KEY) as Promise<string[]>,
    write: async (id, text) => void (await redis.hset(KEY, { [id]: text })),
    replace: async (id, before, text) => Number(await redis.eval(REPLACE, [KEY], [id, before, text])) === 1,
    remove: async (id) => void (await redis.hdel(KEY, id)),
  };
}

/** Asked for on every use, because the settings are read when the app runs, not when it is built. */
export function shelf(): Shelf {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
  if (url && token) return database(url, token);
  // Vercel's disk is read-only or disappears, so files there would only look saved.
  if (isHosted()) throw new Error("There is nowhere to keep quizzes: connect an Upstash Redis database to this Vercel project, which sets KV_REST_API_URL and KV_REST_API_TOKEN.");
  return files;
}

// Copies the quizzes kept in local files into the database that .env.local names. Run with: npm run upload
// A quiz that is already there stays as it is, and so do the files.
import { Redis } from "@upstash/redis";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const KEY = "quizzes"; // As in src/lib/shelf.ts.
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token, QUIZ_DATA_DIR: dir = "data/quizzes" } = process.env;
if (!url || !token) {
  console.error("Put KV_REST_API_URL and KV_REST_API_TOKEN into .env.local first.");
  process.exit(1);
}

const redis = new Redis({ url, token });
for (const name of (await readdir(dir)).filter((file) => file.endsWith(".json"))) {
  const text = await readFile(path.join(dir, name), "utf8");
  const quiz = JSON.parse(text);
  const added = await redis.hsetnx(KEY, quiz.id, text);
  console.log(`${added ? "Uploaded" : "Already there"}: ${quiz.setup.title}`);
}

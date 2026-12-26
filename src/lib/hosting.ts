/** Running on Vercel. `vercel env pull` puts VERCEL=1 into .env.local too, but with "development": that is still the owner's computer. */
export const isHosted = () => Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== "development";

/** The agent needs the owner's Claude login and minutes of background work. */
export const ONLY_AT_HOME = "The agent works only on the computer where it's signed in to Claude. Open the app there to write or change quizzes with it.";

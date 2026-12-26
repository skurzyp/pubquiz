import { z } from "zod";

/** Shared contract between the engine, the admin UI and the presenter. */

export const CATEGORIES_PER_ROUND = 3;
/** As many as still fit on the results slide. */
export const MAX_TEAMS = 12;

export const SetupSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    /** Language of the questions and of everything shown on the slides. */
    language: z.enum(["pl", "en"]),
    /** Free text: who plays, how they know each other, the occasion. */
    group: z.string().trim().min(1).max(2000),
    ageFrom: z.number().int().min(5).max(110),
    ageTo: z.number().int().min(5).max(110),
    /** What they know and like. A hint, never the whole quiz. */
    interests: z.string().trim().max(1000),
    /** Subjects to stay away from. */
    avoid: z.string().trim().max(1000),
    difficulty: z.enum(["easy", "medium", "hard"]),
    /** Total number of categories, including music and film ones. */
    categoryCount: z.number().int().min(1).max(12),
    musicCount: z.number().int().min(0).max(12),
    filmCount: z.number().int().min(0).max(12),
    questionsPerCategory: z.number().int().min(3).max(8),
  })
  .refine((s) => s.ageFrom <= s.ageTo, { message: "The youngest age can't be above the oldest.", path: ["ageTo"] })
  .refine((s) => s.musicCount + s.filmCount <= s.categoryCount, {
    message: "There are more music and film categories than categories in total.",
    path: ["categoryCount"],
  });
export type Setup = z.infer<typeof SetupSchema>;

export const MediaSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("itunes"),
    audioUrl: z.string().url(),
    trackTitle: z.string(),
    artist: z.string(),
    artworkUrl: z.string().url().nullable(),
  }),
  z.object({
    provider: z.literal("youtube"),
    videoId: z.string().regex(/^[\w-]{11}$/),
    startSec: z.number().int().min(0),
    endSec: z.number().int().min(1),
    title: z.string(),
  }),
]);
export type Media = z.infer<typeof MediaSchema>;

export const QuestionSchema = z.object({
  id: z.string(),
  prompt: z.string().min(1),
  answer: z.string().min(1),
  /** Other answers the host should accept. */
  accept: z.array(z.string()),
  /** One sentence the host can read out after the answer. */
  funFact: z.string(),
  /** Null on text questions, and on interactive ones whose clip could not be found. */
  media: MediaSchema.nullable(),
});
export type Question = z.infer<typeof QuestionSchema>;

export const CategoryKindSchema = z.enum(["text", "music", "film"]);
export type CategoryKind = z.infer<typeof CategoryKindSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  kind: CategoryKindSchema,
  title: z.string().min(1),
  /** One line under the title; also tells teams what to write down. */
  blurb: z.string(),
  questions: z.array(QuestionSchema),
});
export type Category = z.infer<typeof CategorySchema>;

/** Numeric closest-answer-wins question used only when teams are level. */
export const TiebreakerSchema = z.object({
  prompt: z.string().min(1),
  answer: z.string().min(1),
  funFact: z.string(),
});
export type Tiebreaker = z.infer<typeof TiebreakerSchema>;

export const TeamSchema = z.object({ id: z.string().min(1).max(64), name: z.string().trim().min(1).max(40) });
export type Team = z.infer<typeof TeamSchema>;

/** Points by category id, then team id. */
const PointsSchema = z.record(z.string(), z.record(z.string(), z.number().int().min(0)));

export interface Scores {
  teams: Team[];
  /** A category is here once the organiser has sent in its round. */
  points: z.infer<typeof PointsSchema>;
}

/** Body of PATCH /api/quizzes/[id]/scores. */
export const ScoresPatchSchema = z.object({
  /** Adds a team, or renames the one with this id. */
  team: TeamSchema.optional(),
  /** Id of a team to remove, with its points. */
  removeTeam: z.string().optional(),
  /** Only the points that are new or different. */
  points: PointsSchema.optional(),
  /** Forgets all points, for a fresh start with the same teams. */
  clear: z.literal(true).optional(),
});
export type ScoresPatch = z.infer<typeof ScoresPatchSchema>;

/** Everything the admin asks for in one go before sending the quiz back to the agent. */
export const RevisionSchema = z.object({
  /** Feedback on the quiz as a whole. */
  overall: z.string().trim().max(2000),
  categories: z.array(
    z.object({
      categoryId: z.string(),
      /** replace: new subject. revise: same subject, apply the note. */
      action: z.enum(["replace", "revise"]),
      note: z.string().trim().max(1000),
    }),
  ),
  questions: z.array(
    z.object({
      categoryId: z.string(),
      questionId: z.string(),
      /** replace: different question. adjust: keep it, apply the note. */
      action: z.enum(["replace", "adjust"]),
      note: z.string().trim().max(1000),
    }),
  ),
});
export type Revision = z.infer<typeof RevisionSchema>;

export type StepState = "waiting" | "writing" | "checking" | "finding-clips" | "done" | "failed";

export interface Progress {
  startedAt: string;
  /** Short human sentence, e.g. "Choosing categories". */
  message: string;
  steps: { id: string; label: string; state: StepState }[];
}

export type QuizStatus = "generating" | "review" | "ready" | "failed";

export interface QuizContent {
  categories: Category[];
  tiebreaker: Tiebreaker | null;
}

export interface Quiz extends QuizContent {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** failed only means "nothing usable yet"; a failed revision returns to review with `error` set. */
  status: QuizStatus;
  setup: Setup;
  /** How many times the agent has worked on it. 1 after the first draft. */
  pass: number;
  /** Content before the last agent pass, for undo. */
  previous: QuizContent | null;
  progress: Progress | null;
  error: string | null;
  /** Missing until the organiser enters the teams. */
  scores?: Scores;
}

export interface QuizSummary {
  id: string;
  title: string;
  status: QuizStatus;
  language: Setup["language"];
  categoryTitles: string[];
  questionCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Body of PATCH /api/quizzes/[id]. Only the given keys change. */
export const QuizPatchSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  status: z.enum(["review", "ready"]).optional(),
  categories: z.array(CategorySchema).min(1).optional(),
  tiebreaker: TiebreakerSchema.nullable().optional(),
  /** `updatedAt` of the version that was edited. Lists are sent whole, so on a newer one they would undo someone else's work. */
  basedOn: z.string(),
});
export type QuizPatch = Omit<z.infer<typeof QuizPatchSchema>, "basedOn">;

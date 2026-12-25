import type { Category, Question, QuizContent } from "@/lib/types";

export type Change = "new" | "changed" | null;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** How the quiz differs from the version before the agent's last pass. */
export function compare(previous: QuizContent | null) {
  const categories = new Map(previous?.categories.map((c) => [c.id, c]));
  const questions = new Map(previous?.categories.flatMap((c) => c.questions).map((q) => [q.id, q]));
  return {
    category(category: Category): Change {
      if (!previous) return null;
      const before = categories.get(category.id);
      if (!before) return "new";
      return before.title === category.title && before.blurb === category.blurb ? null : "changed";
    },
    question(question: Question): Change {
      if (!previous) return null;
      const before = questions.get(question.id);
      if (!before) return "new";
      return same(before, question) ? null : "changed";
    },
    tiebreaker: (now: QuizContent["tiebreaker"]): Change => (previous && !same(previous.tiebreaker, now) ? "changed" : null),
  };
}

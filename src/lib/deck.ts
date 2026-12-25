import { CATEGORIES_PER_ROUND, type Category, type Question, type QuizContent, type Tiebreaker } from "./types";

/**
 * The running order of a quiz as a flat list of slides. Pure, so the presenter
 * only has to track a position: { slide index, step within the slide }.
 */
export type Slide =
  | { type: "intro" }
  | { type: "rules" }
  | { type: "category"; round: number; categoryIndex: number; category: Category }
  | { type: "question"; round: number; categoryIndex: number; category: Category; questionIndex: number; question: Question }
  /** All questions of a category at once, for teams that are still writing. */
  | { type: "recap"; round: number; categoryIndex: number; category: Category }
  | { type: "swap"; round: number; categories: Category[] }
  /** steps = number of questions; at step n the first n answers are visible. */
  | { type: "answers"; round: number; categoryIndex: number; category: Category; steps: number }
  | { type: "scores"; round: number; categories: Category[]; isLast: boolean }
  | { type: "tiebreaker"; tiebreaker: Tiebreaker }
  /** steps = 1: the answer appears on click. */
  | { type: "tiebreaker-answer"; tiebreaker: Tiebreaker; steps: 1 }
  | { type: "end" };

export interface Position {
  slide: number;
  step: number;
}

/** Where the presenter remembers its position in this browser. The scores panel follows it there. */
export const positionKey = (quizId: string) => `pubquiz:position:${quizId}`;

export function roundsOf<T>(categories: T[]): T[][] {
  const rounds: T[][] = [];
  for (let i = 0; i < categories.length; i += CATEGORIES_PER_ROUND) rounds.push(categories.slice(i, i + CATEGORIES_PER_ROUND));
  return rounds;
}

export function buildDeck(quiz: QuizContent): Slide[] {
  const slides: Slide[] = [{ type: "intro" }, { type: "rules" }];
  const rounds = roundsOf(quiz.categories);

  rounds.forEach((categories, r) => {
    const round = r + 1;
    const indexOf = (i: number) => r * CATEGORIES_PER_ROUND + i;

    categories.forEach((category, i) => {
      const categoryIndex = indexOf(i);
      slides.push({ type: "category", round, categoryIndex, category });
      category.questions.forEach((question, questionIndex) =>
        slides.push({ type: "question", round, categoryIndex, category, questionIndex, question }),
      );
      slides.push({ type: "recap", round, categoryIndex, category });
    });

    slides.push({ type: "swap", round, categories });
    categories.forEach((category, i) =>
      slides.push({ type: "answers", round, categoryIndex: indexOf(i), category, steps: category.questions.length }),
    );
    slides.push({ type: "scores", round, categories, isLast: round === rounds.length });
  });

  if (quiz.tiebreaker) {
    slides.push({ type: "tiebreaker", tiebreaker: quiz.tiebreaker });
    slides.push({ type: "tiebreaker-answer", tiebreaker: quiz.tiebreaker, steps: 1 });
  }
  slides.push({ type: "end" });
  return slides;
}

export const stepsOf = (slide: Slide): number => ("steps" in slide ? slide.steps : 0);

export function next(deck: Slide[], pos: Position): Position {
  if (pos.step < stepsOf(deck[pos.slide])) return { slide: pos.slide, step: pos.step + 1 };
  return pos.slide < deck.length - 1 ? { slide: pos.slide + 1, step: 0 } : pos;
}

/** Going back onto a stepped slide shows it fully revealed. */
export function previous(deck: Slide[], pos: Position): Position {
  if (pos.step > 0) return { slide: pos.slide, step: pos.step - 1 };
  if (pos.slide === 0) return pos;
  return { slide: pos.slide - 1, step: stepsOf(deck[pos.slide - 1]) };
}

/** Keeps a remembered position valid after the quiz has been edited. */
export function clamp(deck: Slide[], pos: Position): Position {
  const slide = Math.min(Math.max(0, Math.trunc(pos.slide) || 0), deck.length - 1);
  return { slide, step: Math.min(Math.max(0, Math.trunc(pos.step) || 0), stepsOf(deck[slide])) };
}

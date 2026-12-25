import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnswerCards, type CardCategory } from "@/components/cards/AnswerCards";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Answer cards" };

export default async function CardsPage({ params }: { params: Promise<{ id: string }> }) {
  const quiz = await getQuiz((await params).id);
  if (!quiz) notFound();
  // Only what gets printed is sent to the browser, so no answer can end up on a card.
  const categories: CardCategory[] = quiz.categories.map((c) => ({ id: c.id, title: c.title, kind: c.kind, count: c.questions.length }));
  return (
    <AnswerCards
      quizId={quiz.id}
      title={quiz.setup.title}
      language={quiz.setup.language}
      categories={categories}
      hasTiebreaker={quiz.tiebreaker !== null}
    />
  );
}

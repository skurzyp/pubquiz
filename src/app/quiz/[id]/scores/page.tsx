import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStrings } from "@/components/admin/language.server";
import { ScoresPanel, type PanelCategory } from "@/components/admin/ScoresPanel";
import { buildDeck } from "@/lib/deck";
import { NO_SCORES } from "@/lib/scores";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getStrings()).scores.title };
}

export default async function ScoresPage({ params }: { params: Promise<{ id: string }> }) {
  const quiz = await getQuiz((await params).id);
  if (!quiz) notFound();
  // No questions or answers: this window may be open on a table where players walk by.
  const categories: PanelCategory[] = quiz.categories.map((c) => ({ id: c.id, title: c.title, kind: c.kind, count: c.questions.length }));
  return (
    <ScoresPanel
      quizId={quiz.id}
      title={quiz.setup.title}
      language={quiz.setup.language}
      categories={categories}
      roundOfSlide={buildDeck(quiz).map((slide) => ("round" in slide ? slide.round : null))}
      initial={quiz.scores ?? NO_SCORES}
    />
  );
}

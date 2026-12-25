import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStrings } from "@/components/admin/language.server";
import { QuizScreen } from "@/components/admin/QuizScreen";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getQuiz((await params).id))?.setup.title ?? (await getStrings()).quizNotFound };
}

export default async function QuizPage({ params }: Props) {
  const quiz = await getQuiz((await params).id);
  if (!quiz) notFound();
  return <QuizScreen key={quiz.id} initial={quiz} />;
}

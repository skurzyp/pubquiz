import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Presenter } from "@/components/play/Presenter";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const quiz = await getQuiz((await params).id);
  return { title: quiz?.setup.title };
}

export default async function PlayPage({ params }: Props) {
  const quiz = await getQuiz((await params).id);
  if (!quiz) notFound();
  return <Presenter quiz={quiz} />;
}

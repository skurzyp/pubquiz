import type { Metadata } from "next";
import Link from "next/link";
import { SetupForm } from "@/components/admin/SetupForm";
import ui from "@/components/admin/ui.module.css";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New quiz" };

export default async function NewQuiz({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  const source = typeof from === "string" ? await getQuiz(from) : null;
  return (
    <main className={ui.page}>
      <Link className={ui.back} href="/">All quizzes</Link>
      <h1>New quiz</h1>
      <p style={{ margin: "0.5rem 0 1.5rem" }}>
        {source ? `Filled in from “${source.setup.title}”. Change what you like.` : "Describe the people and the evening. You check every question before anyone plays."}
      </p>
      {from && !source && <p className={ui.warning} style={{ marginBottom: "0.75rem" }}>That quiz no longer exists, so the form starts empty.</p>}
      <SetupForm from={source?.setup ?? null} />
    </main>
  );
}

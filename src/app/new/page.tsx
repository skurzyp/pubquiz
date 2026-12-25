import type { Metadata } from "next";
import { getStrings } from "@/components/admin/language.server";
import { SetupForm } from "@/components/admin/SetupForm";
import { TopBar } from "@/components/admin/TopBar";
import ui from "@/components/admin/ui.module.css";
import { isHosted, ONLY_AT_HOME } from "@/lib/hosting";
import { getQuiz } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getStrings()).newQuiz };
}

export default async function NewQuiz({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const t = await getStrings();
  if (isHosted())
    return (
      <main className={ui.page}>
        <TopBar />
        <h1>{t.newQuiz}</h1>
        <p className={ui.notice} style={{ marginTop: "1.5rem" }}>{t.message(ONLY_AT_HOME)}</p>
      </main>
    );
  const { from } = await searchParams;
  const source = typeof from === "string" ? await getQuiz(from) : null;
  return (
    <main className={ui.page}>
      <TopBar />
      <h1>{t.newQuiz}</h1>
      <p style={{ margin: "0.5rem 0 1.5rem" }}>
        {source ? t.setup.filledFrom(source.setup.title) : t.setup.intro}
      </p>
      {from && !source && <p className={ui.warning} style={{ marginBottom: "0.75rem" }}>{t.setup.sourceGone}</p>}
      <SetupForm from={source?.setup ?? null} />
    </main>
  );
}

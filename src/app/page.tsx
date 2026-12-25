import Link from "next/link";
import { HomeList } from "@/components/admin/HomeList";
import { getStrings } from "@/components/admin/language.server";
import { Mat } from "@/components/admin/Mat";
import { TopBar } from "@/components/admin/TopBar";
import styles from "@/components/admin/home.module.css";
import ui from "@/components/admin/ui.module.css";
import { listQuizzes, summarise } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const t = await getStrings();
  const quizzes = (await listQuizzes()).map((q) => ({ ...summarise(q), kinds: q.categories.map((c) => c.kind) }));
  return (
    <main className={ui.page}>
      <TopBar back={false} />
      <header className={styles.header}>
        <div>
          <h1>Homemade Pub Quiz</h1>
          <p>{t.home.intro}</p>
        </div>
        <Link className={ui.primary} href="/new">{t.newQuiz}</Link>
      </header>
      {quizzes.length > 0 ? (
        <HomeList quizzes={quizzes} />
      ) : (
        <section className={`${ui.sheet} ${styles.empty}`}>
          <div className={styles.mats} aria-hidden="true">
            <Mat index={0} kind="text" />
            <Mat index={1} kind="music" />
            <Mat index={2} kind="film" />
          </div>
          <h2>{t.home.emptyTitle}</h2>
          <p>{t.home.empty}</p>
        </section>
      )}
    </main>
  );
}

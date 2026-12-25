import Link from "next/link";
import { HomeList } from "@/components/admin/HomeList";
import { Mat } from "@/components/admin/Mat";
import styles from "@/components/admin/home.module.css";
import ui from "@/components/admin/ui.module.css";
import { listQuizzes, summarise } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const quizzes = (await listQuizzes()).map((q) => ({ ...summarise(q), kinds: q.categories.map((c) => c.kind) }));
  return (
    <main className={ui.page}>
      <header className={styles.header}>
        <div>
          <h1>Homemade Pub Quiz</h1>
          <p>A pub quiz written for your own friends, run from one screen while teams answer on paper.</p>
        </div>
        <Link className={ui.primary} href="/new">New quiz</Link>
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
          <h2>No quizzes yet</h2>
          <p>Press “New quiz” and describe who’s coming. Claude writes the questions, you check them and ask for changes, then you play.</p>
        </section>
      )}
    </main>
  );
}

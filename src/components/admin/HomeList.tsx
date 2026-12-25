"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { landing, play, takeHold } from "@/components/motion/motion";
import type { CategoryKind, QuizSummary } from "@/lib/types";
import { api, messageOf } from "./api";
import { ConfirmButton } from "./ConfirmButton";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import { Menu } from "./Menu";
import { Pint } from "./Pint";
import menu from "./Menu.module.css";
import styles from "./home.module.css";
import ui from "./ui.module.css";

export type HomeQuiz = QuizSummary & { kinds: CategoryKind[] };

/** The home screen: `children` and the newest quiz share the ink stage, older quizzes lie on the table below. */
export function HomeList({ quizzes, children }: { quizzes: HomeQuiz[]; children: ReactNode }) {
  const t = useStrings();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const writing = quizzes.some((q) => q.status === "generating");

  useEffect(() => {
    if (!writing) return;
    // Asking the API first lets it notice work that died with a restart; the page alone only reads files.
    const timer = setInterval(() => void api("/api/quizzes").catch(() => undefined).then(() => router.refresh()), 4000);
    return () => clearInterval(timer);
  }, [writing, router]);

  const stage = useRef<HTMLDivElement>(null);
  // Once per visit: refreshing while a quiz is written must not throw the mats again.
  useLayoutEffect(() => {
    const element = stage.current!;
    const mats = element.querySelectorAll(`.${styles.table} li > :first-child`);
    if (!mats.length || !takeHold(mats[0], element)) return;
    const stop = play(mats, landing);
    return () => {
      stop?.();
      delete element.dataset.moved;
    };
  }, []);

  async function remove(id: string) {
    setError(null);
    try {
      await api(`/api/quizzes/${id}`, "DELETE");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  // The newest quiz is the one being worked on or about to be played. One that failed doesn't earn the spot.
  const featured = quizzes.find((q) => q.status !== "failed");
  const others = quizzes.filter((q) => q !== featured);

  return (
    <>
      <div ref={stage} className={styles.stage}>
        <div className={`${ui.page} ${styles.onStage}`}>
          {children}
          {error && <p className={ui.error} role="alert">{t.message(error)}</p>}
          {(featured || quizzes.length === 0) && <Pint className={styles.pint} pour bubbles={5} />}
          {featured && <Featured quiz={featured} remove={remove} />}
        </div>
      </div>
      {others.length > 0 && (
        <section className={`${ui.page} ${styles.others}`} aria-labelledby={featured && "others"}>
          {featured && <h2 id="others">{t.home.others}</h2>}
          <ul className={styles.list}>
            {others.map((quiz) => <Row key={quiz.id} quiz={quiz} remove={remove} />)}
          </ul>
        </section>
      )}
    </>
  );
}

type ItemProps = { quiz: HomeQuiz; remove: (id: string) => Promise<void> };

function State({ quiz }: { quiz: HomeQuiz }) {
  return <span className={`${styles.state} ${styles[quiz.status]}`}>{useStrings().home.states[quiz.status]}</span>;
}

/** The quiz on the table: its categories laid out as mats. */
function Featured({ quiz, remove }: ItemProps) {
  const t = useStrings();
  return (
    <article className={styles.featured}>
      <div className={styles.intro}>
        <State quiz={quiz} />
        <h2 lang={quiz.language}><Link href={`/quiz/${quiz.id}`}>{quiz.title}</Link></h2>
        {quiz.categoryTitles.length > 0 && <p>{t.categories(quiz.categoryTitles.length)}, {t.questions(quiz.questionCount)}</p>}
      </div>
      <div className={ui.row}>
        {quiz.status === "ready" && <Link className={`${ui.primary} ${styles.main}`} href={`/quiz/${quiz.id}/play`}>{t.play}</Link>}
        <Link className={`${ui.button} ${quiz.status === "ready" ? styles.secondary : styles.main}`} href={`/quiz/${quiz.id}`}>{t.home.open}</Link>
        <Link className={`${ui.quiet} ${styles.reuse}`} href={`/new?from=${quiz.id}`}>{t.home.reuse}</Link>
        <span className={styles.delete}>
          <ConfirmButton label={t.delete} name={t.home.deleteName(quiz.title)} question={t.deleteQuiz.question} confirm={t.deleteQuiz.confirm} onConfirm={() => remove(quiz.id)} />
        </span>
      </div>
      {quiz.categoryTitles.length > 0 && (
        <ul className={styles.table} aria-label={t.home.categories}>
          {quiz.categoryTitles.map((title, i) => (
            <li key={i}>
              <Mat index={i} kind={quiz.kinds[i]} size="large" />
              <span lang={quiz.language}>{title}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function Row({ quiz, remove }: ItemProps) {
  const t = useStrings();
  return (
    <li className={styles.quiz}>
      <div className={styles.about}>
        <div className={styles.head}>
          <h3 lang={quiz.language}><Link href={`/quiz/${quiz.id}`}>{quiz.title}</Link></h3>
          <State quiz={quiz} />
        </div>
        {quiz.categoryTitles.length > 0 && (
          <div className={styles.summary}>
            <span className={styles.mats} aria-hidden="true">
              {quiz.kinds.map((kind, i) => <Mat key={i} index={i} kind={kind} size="tiny" />)}
            </span>
            <p className={ui.muted} lang={quiz.language}>{quiz.categoryTitles.join(", ")}</p>
          </div>
        )}
      </div>
      <div className={styles.rowActions}>
        {quiz.status === "ready" && <Link className={ui.button} href={`/quiz/${quiz.id}/play`}>{t.play}</Link>}
        <Link className={ui.button} href={`/quiz/${quiz.id}`}>{t.home.open}</Link>
        <Menu name={t.home.moreName(quiz.title)}>
          <Link className={menu.item} href={`/new?from=${quiz.id}`}>{t.home.reuse}</Link>
          <div data-keep-open>
            <ConfirmButton className={menu.item} label={t.delete} name={t.home.deleteName(quiz.title)} question={t.deleteQuiz.question} confirm={t.deleteQuiz.confirm} onConfirm={() => remove(quiz.id)} />
          </div>
        </Menu>
      </div>
    </li>
  );
}

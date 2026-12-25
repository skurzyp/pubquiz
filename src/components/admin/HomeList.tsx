"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CategoryKind, QuizSummary } from "@/lib/types";
import { api, messageOf } from "./api";
import { ConfirmButton } from "./ConfirmButton";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import styles from "./home.module.css";
import ui from "./ui.module.css";

export type HomeQuiz = QuizSummary & { kinds: CategoryKind[] };

export function HomeList({ quizzes }: { quizzes: HomeQuiz[] }) {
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

  async function remove(id: string) {
    setError(null);
    try {
      await api(`/api/quizzes/${id}`, "DELETE");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <>
      {error && <p className={ui.error} role="alert">{t.message(error)}</p>}
      <ul className={styles.list}>
        {quizzes.map((quiz) => (
          <li key={quiz.id} className={styles.quiz}>
            <div className={styles.head}>
              <h2 lang={quiz.language}><Link href={`/quiz/${quiz.id}`}>{quiz.title}</Link></h2>
              <span className={`${styles.state} ${styles[quiz.status]}`}>{t.home.states[quiz.status]}</span>
            </div>
            {quiz.categoryTitles.length > 0 && (
              <>
                <p className={ui.muted}>{t.categories(quiz.categoryTitles.length)}, {t.questions(quiz.questionCount)}</p>
                <ul className={styles.categories} aria-label={t.home.categories}>
                  {quiz.categoryTitles.map((title, i) => (
                    <li key={i}>
                      <Mat index={i} kind={quiz.kinds[i]} size="small" />
                      <span lang={quiz.language}>{title}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className={ui.row}>
              {quiz.status === "ready" && <Link className={ui.primary} href={`/quiz/${quiz.id}/play`}>{t.play}</Link>}
              <Link className={ui.button} href={`/quiz/${quiz.id}`}>{t.home.open}</Link>
              <Link className={ui.quiet} href={`/new?from=${quiz.id}`}>{t.home.reuse}</Link>
              <span className={styles.delete}>
                <ConfirmButton label={t.delete} name={t.home.deleteName(quiz.title)} question={t.deleteQuiz.question} confirm={t.deleteQuiz.confirm} onConfirm={() => remove(quiz.id)} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

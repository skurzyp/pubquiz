"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CategoryKind, QuizStatus, QuizSummary } from "@/lib/types";
import { api, messageOf } from "./api";
import { ConfirmButton } from "./ConfirmButton";
import { Mat } from "./Mat";
import styles from "./home.module.css";
import ui from "./ui.module.css";

const STATE: Record<QuizStatus, string> = {
  generating: "Being written",
  review: "Needs your review",
  ready: "Ready to play",
  failed: "Didn't finish",
};

export type HomeQuiz = QuizSummary & { kinds: CategoryKind[] };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function HomeList({ quizzes }: { quizzes: HomeQuiz[] }) {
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
      {error && <p className={ui.error} role="alert">{error}</p>}
      <ul className={styles.list}>
        {quizzes.map((quiz) => (
          <li key={quiz.id} className={styles.quiz}>
            <div className={styles.head}>
              <h2 lang={quiz.language}><Link href={`/quiz/${quiz.id}`}>{quiz.title}</Link></h2>
              <span className={`${styles.state} ${styles[quiz.status]}`}>{STATE[quiz.status]}</span>
            </div>
            {quiz.categoryTitles.length > 0 && (
              <>
                <p className={ui.muted}>{plural(quiz.categoryTitles.length, "category", "categories")}, {plural(quiz.questionCount, "question")}</p>
                <ul className={styles.categories} aria-label="Categories">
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
              {quiz.status === "ready" && <Link className={ui.primary} href={`/quiz/${quiz.id}/play`}>Play</Link>}
              <Link className={ui.button} href={`/quiz/${quiz.id}`}>Open</Link>
              <Link className={ui.quiet} href={`/new?from=${quiz.id}`}>Use this group again</Link>
              <span className={styles.delete}>
                <ConfirmButton label="Delete" name={`Delete ${quiz.title}`} question="Delete this quiz for good?" confirm="Delete quiz" onConfirm={() => remove(quiz.id)} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

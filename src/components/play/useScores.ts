import { useEffect, useState } from "react";
import { api } from "@/components/admin/api";
import { NO_SCORES } from "@/lib/scores";
import type { Quiz, Scores } from "@/lib/types";

/** The points sent from the scores panel, asked for every second while `watching`. */
export function useScores(quiz: Quiz, watching: boolean): Scores {
  const [scores, setScores] = useState(quiz.scores ?? NO_SCORES);
  useEffect(() => {
    if (!watching) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      // A failed request is simply asked again; nothing on the big screen should mention it.
      const latest = await api<Scores>(`/api/quizzes/${quiz.id}/scores`).catch(() => null);
      if (stopped) return;
      // The same object as long as nothing changed, or the board would start moving again.
      if (latest) setScores((s) => (JSON.stringify(s) === JSON.stringify(latest) ? s : latest));
      timer = setTimeout(ask, 1000);
    };
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [quiz.id, watching]);
  return scores;
}

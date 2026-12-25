import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/components/admin/api";
import type { Scores } from "@/lib/types";

/**
 * The points as saved, asked for every second while `watching`: the big screen waits for the panel, and a panel
 * for another one. `accept` takes in the answer to a change made here.
 */
export function useScores(quizId: string, initial: Scores, watching: boolean) {
  const [scores, setScores] = useState(initial);
  const changes = useRef(0);
  const accept = useCallback((latest: Scores) => {
    changes.current++;
    setScores(latest);
  }, []);

  useEffect(() => {
    if (!watching) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const asked = changes.current;
      // A failed request is simply asked again; nothing on the big screen should mention it.
      const latest = await api<Scores>(`/api/quizzes/${quizId}/scores`).catch((e) => {
        // Logged out: no answer will ever come, so go through the login page and back here.
        if (!stopped && e instanceof ApiError && e.status === 401) location.reload();
        return null;
      });
      if (stopped) return;
      // An answer from before a change made here is out of date. And the same object as long as nothing changed, or the board would start moving again.
      if (latest && asked === changes.current) setScores((s) => (JSON.stringify(s) === JSON.stringify(latest) ? s : latest));
      timer = setTimeout(ask, 1000);
    };
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [quizId, watching]);
  return [scores, accept] as const;
}

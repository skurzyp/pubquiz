"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Quiz, QuizPatch } from "@/lib/types";
import { api, ApiError, messageOf } from "./api";
import { ConfirmButton } from "./ConfirmButton";
import { useHosted } from "./Hosted";
import { useStrings } from "./Language";
import { ProgressView } from "./ProgressView";
import { Review } from "./Review";
import { TopBar } from "./TopBar";
import ui from "./ui.module.css";

/** Saves a change computed from the latest version of the quiz. Rejects with a message fit to show. */
export type Save = (change: (quiz: Quiz) => QuizPatch) => Promise<void>;

/** All that can be edited here. Points aren't, so new ones don't get in the way of an edit. */
const contentOf = (quiz: Quiz) => JSON.stringify([quiz.setup.title, quiz.status, quiz.categories, quiz.tiebreaker]);

export function QuizScreen({ initial }: { initial: Quiz }) {
  const t = useStrings();
  const router = useRouter();
  const hosted = useHosted();
  const [quiz, setQuiz] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(initial);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const url = `/api/quizzes/${initial.id}`;

  const accept = useCallback((next: Quiz) => {
    latest.current = next;
    setQuiz(next);
  }, []);

  const reload = useCallback(async () => {
    try {
      accept(await api<Quiz>(url));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setGone(true);
      else setError(messageOf(e));
    }
  }, [url, accept]);

  // The page may have been restored from the router cache, so ask again on arrival.
  useEffect(() => void reload(), [reload]);

  useEffect(() => {
    if (quiz.status !== "generating") return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const poll = async () => {
      await reload();
      if (!stopped) timer = setTimeout(poll, 2000);
    };
    timer = setTimeout(poll, 2000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [quiz.status, reload]);

  // Edits go out one at a time: each patch carries whole lists, so it must build on the one before.
  const save = useCallback<Save>(
    (change) => {
      const send = async (): Promise<void> => {
        const base = latest.current;
        try {
          accept(await api<Quiz>(url, "PATCH", { ...change(base), basedOn: base.updatedAt }));
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 412)) throw e;
          const newer = await api<Quiz>(url);
          accept(newer);
          if (contentOf(newer) !== contentOf(base)) throw e;
          await send();
        }
      };
      const run = queue.current.then(send);
      queue.current = run.catch(() => undefined);
      return run;
    },
    [url, accept],
  );

  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await reload();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await api(url, "DELETE");
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  if (gone)
    return (
      <main className={ui.page}>
        <TopBar />
        <h1>{t.screen.deleted}</h1>
      </main>
    );

  if (quiz.status === "generating")
    return (
      <main className={ui.page}>
        <TopBar />
        <ProgressView quiz={quiz} busy={busy} error={error} onStop={() => act(() => api(`${url}/cancel`, "POST"))} />
      </main>
    );

  if (quiz.status === "failed")
    return (
      <main className={ui.page}>
        <TopBar />
        <section className={ui.sheet} style={{ display: "grid", gap: "1rem" }}>
          <h1>{t.screen.failed}</h1>
          <p lang={quiz.setup.language}><strong>{quiz.setup.title}</strong></p>
          <p className={ui.error}>{quiz.error ? t.message(quiz.error) : t.screen.nothing}</p>
          {error && <p className={ui.error} role="alert">{t.message(error)}</p>}
          <div className={ui.row}>
            {!hosted && (
              <>
                <button type="button" className={ui.primary} disabled={busy} onClick={() => act(() => api(`${url}/retry`, "POST"))}>{t.screen.retry}</button>
                <Link className={ui.button} href={`/new?from=${quiz.id}`}>{t.screen.changeSetup}</Link>
              </>
            )}
            <ConfirmButton label={t.delete} question={t.deleteQuiz.question} confirm={t.deleteQuiz.confirm} onConfirm={remove} />
          </div>
        </section>
      </main>
    );

  return (
    <main className={ui.page}>
      <TopBar />
      <Review quiz={quiz} save={save} act={act} busy={busy} error={error} />
    </main>
  );
}

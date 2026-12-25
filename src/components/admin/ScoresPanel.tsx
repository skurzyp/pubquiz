"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { positionKey, roundsOf } from "@/lib/deck";
import { isScored } from "@/lib/scores";
import { MAX_TEAMS, type Category, type Scores, type ScoresPatch, type Setup, type Team } from "@/lib/types";
import { api } from "./api";
import { ConfirmButton } from "./ConfirmButton";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import { TopBar } from "./TopBar";
import { useAction } from "./useAction";
import styles from "./scores.module.css";
import ui from "./ui.module.css";

export type PanelCategory = Pick<Category, "id" | "title" | "kind"> & { count: number };
/** What has been typed but not sent, by category id, then team id. */
type Draft = Record<string, Record<string, string>>;

/** The organiser's own window: teams, and points after each round. The big screen picks them up from the server. */
export function ScoresPanel({ quizId, title, language, categories, roundOfSlide, initial }: {
  quizId: string;
  title: string;
  language: Setup["language"];
  categories: PanelCategory[];
  /** The round each slide belongs to, to follow the presentation in the other window. */
  roundOfSlide: (number | null)[];
  initial: Scores;
}) {
  const strings = useStrings();
  const t = strings.scores;
  const [scores, setScores] = useState(initial);
  const { teams } = scores;
  const rounds = roundsOf(categories);
  const [round, setRound] = useState(() => {
    const next = rounds.findIndex((r) => !isScored(r, initial));
    return next < 0 ? rounds.length : next + 1;
  });
  const [draft, setDraft] = useDraft(quizId);
  const action = useAction();
  useFollow(quizId, roundOfSlide, setRound);

  const send = (patch: ScoresPatch) => action.run(async () => setScores(await api<Scores>(`/api/quizzes/${quizId}/scores`, "PATCH", patch)));

  return (
    <main className={ui.page}>
      <TopBar back={false} />
      <header className={styles.header}>
        <h1>{t.title}</h1>
        <p className={ui.muted} lang={language}>{title}</p>
      </header>
      {action.error && <p className={`${ui.error} ${styles.problem}`} role="alert">{strings.notSaved(strings.message(action.error))}</p>}

      <div className={styles.parts}>
        {teams.length > 0 && rounds.length > 0 && (
          <section className={ui.sheet}>
            <div className={styles.rounds} role="group" aria-label={t.rounds}>
              {rounds.map((r, i) => (
                <button key={i} type="button" className={ui.button} aria-pressed={round === i + 1} onClick={() => setRound(i + 1)}>
                  {strings.round(i + 1)}{isScored(r, scores) && <span role="img" aria-label={t.sent}>{"\u00a0✓"}</span>}
                </button>
              ))}
            </div>
            <RoundForm
              key={round}
              round={round}
              categories={rounds[round - 1]}
              firstIndex={rounds.slice(0, round - 1).flat().length}
              language={language}
              scores={scores}
              draft={draft}
              setDraft={setDraft}
              pending={action.pending}
              send={send}
            />
          </section>
        )}
        <Teams teams={teams} pending={action.pending} save={(next) => send({ teams: next })} />
        {Object.keys(scores.points).length > 0 && (
          <ConfirmButton
            label={t.startOver}
            question={t.startOverQuestion}
            confirm={t.startOverConfirm}
            disabled={action.pending}
            onConfirm={async () => {
              if (!(await send({ clear: true }))) return;
              setDraft({});
              setRound(1);
            }}
          />
        )}
      </div>
    </main>
  );
}

function RoundForm({ round, categories, firstIndex, language, scores, draft, setDraft, pending, send }: {
  round: number;
  categories: PanelCategory[];
  firstIndex: number;
  language: string;
  scores: Scores;
  draft: Draft;
  setDraft: (change: Draft | ((draft: Draft) => Draft)) => void;
  pending: boolean;
  send: (patch: ScoresPatch) => Promise<boolean>;
}) {
  const strings = useStrings();
  const t = strings.scores;
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { teams } = scores;
  const sent = isScored(categories, scores);

  const saved = (c: PanelCategory, team: Team) => String(scores.points[c.id]?.[team.id] ?? "");
  const value = (c: PanelCategory, team: Team) => draft[c.id]?.[team.id] ?? saved(c, team);
  const tooMany = (c: PanelCategory, team: Team) => Number(value(c, team)) > c.count;
  const cells = categories.flatMap((c) => teams.map((team) => ({ c, team })));
  const missing = cells.filter(({ c, team }) => value(c, team) === "").length;
  const wrong = cells.some(({ c, team }) => tooMany(c, team));
  const changed = cells.some(({ c, team }) => value(c, team) !== saved(c, team));

  function type(input: HTMLInputElement, c: PanelCategory, team: Team) {
    const digits = input.value.replace(/\D/g, "").slice(0, 2);
    setDraft((d) => ({ ...d, [c.id]: { ...d[c.id], [team.id]: digits } }));
    // On to the next box as soon as no further digit could belong to this one.
    const points = Number(digits);
    if (digits === "" || points > c.count || (points !== 0 && points * 10 <= c.count)) return;
    const boxes = [...form.current!.querySelectorAll<HTMLElement>("input, button")];
    boxes[boxes.indexOf(input) + 1]?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (missing || wrong) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const points = Object.fromEntries(categories.map((c) => [c.id, Object.fromEntries(teams.map((team) => [team.id, Number(value(c, team))]))]));
    if (!(await send({ points }))) return;
    setTried(false);
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([id]) => !categories.some((c) => c.id === id))));
  }

  return (
    <form ref={form} onSubmit={submit} className={styles.form} noValidate>
      <p className={ui.muted}>{t.hint}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t.team}</th>
            {categories.map((c, i) => (
              <th key={c.id} scope="col">
                <Mat index={firstIndex + i} kind={c.kind} size="tiny" />
                <span lang={language}>{c.title}</span>
              </th>
            ))}
            <th scope="col">{t.sum}</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <tr key={team.id}>
              <th scope="row">{team.name}</th>
              {categories.map((c) => (
                <td key={c.id}>
                  <input
                    className={ui.input}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`${team.name}, ${c.title}`}
                    placeholder={`0–${c.count}`}
                    value={value(c, team)}
                    aria-invalid={tooMany(c, team) || (tried && value(c, team) === "") || undefined}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => type(e.target, c, team)}
                  />
                </td>
              ))}
              <td className={styles.sum}>{categories.reduce((n, c) => n + Number(value(c, team)), 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {wrong ? <p className={ui.fieldError} role="alert">{t.tooMany}</p> : tried && missing > 0 && <p className={ui.fieldError} role="alert">{t.missing(missing)}</p>}
      <div className={ui.row}>
        <button className={ui.primary} disabled={pending || (sent && !changed)}>{pending ? strings.sending : sent ? t.update : t.show}</button>
        {sent && <p role="status">{changed ? t.unsent : t.shown(round)}</p>}
      </div>
    </form>
  );
}

function Teams({ teams, pending, save }: { teams: Team[]; pending: boolean; save: (teams: Team[]) => Promise<boolean> }) {
  const t = useStrings().scores;
  const [name, setName] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || pending) return;
    // Not crypto.randomUUID, which browsers only offer on localhost and https.
    if (await save([...teams, { id: Math.random().toString(36).slice(2, 10), name: name.trim() }])) setName("");
  }

  return (
    <section className={`${ui.sheet} ${styles.teams}`}>
      <h2>{t.teams}</h2>
      {teams.length === 0 && <p className={ui.muted}>{t.noTeams}</p>}
      <ul>
        {teams.map((team) => (
          <li key={team.id} className={styles.team}>
            <input
              className={ui.input}
              aria-label={t.teamName}
              maxLength={40}
              defaultValue={team.name}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={async (e) => {
                const input = e.currentTarget;
                const renamed = input.value.trim();
                if (renamed === team.name) return;
                if (!renamed || !(await save(teams.map((other) => (other.id === team.id ? { ...team, name: renamed } : other))))) input.value = team.name;
              }}
            />
            <ConfirmButton label={t.remove} name={t.removeName(team.name)} question={t.removeQuestion} confirm={t.removeConfirm} disabled={pending} onConfirm={() => save(teams.filter((other) => other.id !== team.id))} />
          </li>
        ))}
      </ul>
      {teams.length < MAX_TEAMS ? (
        <form className={styles.add} onSubmit={add}>
          <input className={ui.input} aria-label={t.newTeam} placeholder={t.newTeam} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoFocus={teams.length === 0} />
          <button className={ui.button} disabled={pending || !name.trim()}>{t.add}</button>
        </form>
      ) : (
        <p className={ui.muted}>{t.full(MAX_TEAMS)}</p>
      )}
    </section>
  );
}

/** Points typed but not sent yet, kept in this browser so that closing the window loses nothing. */
function useDraft(quizId: string) {
  const key = `pubquiz:scores-draft:${quizId}`;
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => {
    try {
      setDraft(JSON.parse(localStorage.getItem(key) ?? "{}"));
    } catch {
      setDraft({});
    }
  }, [key]);
  useEffect(() => {
    if (!draft) return;
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Not remembering the draft is harmless.
    }
  }, [draft, key]);
  const change = (next: Draft | ((draft: Draft) => Draft)) => setDraft((d) => (typeof next === "function" ? next(d ?? {}) : next));
  return [draft ?? {}, change] as const;
}

/** Turns to the round the presentation is in, whenever it enters another one. In between, the organiser can look at any round. */
function useFollow(quizId: string, roundOfSlide: (number | null)[], setRound: (round: number) => void) {
  const last = useRef<number>(null);
  useEffect(() => {
    const key = positionKey(quizId);
    const follow = (position: string | null) => {
      try {
        const round = roundOfSlide[JSON.parse(position ?? "null")?.slide];
        if (!round || round === last.current) return;
        last.current = round;
        setRound(round);
      } catch {
        // An unreadable position is one we don't follow.
      }
    };
    try {
      follow(localStorage.getItem(key));
    } catch {
      // Storage is blocked: the organiser picks the round.
    }
    const onStorage = (e: StorageEvent) => e.key === key && follow(e.newValue);
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [quizId, roundOfSlide, setRound]);
}

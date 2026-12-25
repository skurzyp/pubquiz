"use client";

import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { play, toss } from "@/components/motion/motion";
import { CATEGORIES_PER_ROUND, SetupSchema, type CategoryKind, type Setup } from "@/lib/types";
import { roundsOf } from "@/lib/deck";
import { api, messageOf } from "./api";
import { Field } from "./Field";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import type { UiStrings } from "./strings";
import styles from "./setup.module.css";
import ui from "./ui.module.css";

const DEFAULTS: Setup = {
  title: "", language: "pl", group: "", ageFrom: 25, ageTo: 40, interests: "", avoid: "",
  difficulty: "medium", categoryCount: 6, musicCount: 1, filmCount: 1, questionsPerCategory: 5,
};

const NUMBERS = ["ageFrom", "ageTo", "categoryCount", "musicCount", "filmCount", "questionsPerCategory"] as const;
type NumberKey = (typeof NUMBERS)[number];
type Values = Omit<Setup, NumberKey> & Record<NumberKey, string>;
type Errors = Partial<Record<keyof Setup, string>>;

const LEVELS = ["easy", "medium", "hard"] as const;

const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

function validate(values: Values, t: UiStrings): { setup?: Setup; errors: Errors } {
  const candidate = { ...values, ...Object.fromEntries(NUMBERS.map((key) => [key, toNumber(values[key])])) };
  const result = SetupSchema.safeParse(candidate);
  if (result.success) return { setup: result.data, errors: {} };
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof Setup;
    errors[key] ??= issue.code === "custom" ? t.message(issue.message) : t.setup.errors[key];
  }
  return { errors };
}

export function SetupForm({ from }: { from: Setup | null }) {
  const strings = useStrings();
  const t = strings.setup;
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => {
    const start = from ?? DEFAULTS;
    return { ...start, ...(Object.fromEntries(NUMBERS.map((key) => [key, String(start[key])])) as Record<NumberKey, string>) };
  });
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const checked = validate(values, strings);
  const errors = tried ? checked.errors : {};
  const set = <K extends keyof Values>(key: K) => (value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const bind = (key: keyof Values) => ({ value: values[key] as string, onValue: set(key) as (value: string) => void, error: errors[key] });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    setFailure(null);
    if (!checked.setup) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSending(true);
    try {
      const { id } = await api<{ id: string }>("/api/quizzes", "POST", checked.setup);
      router.push(`/quiz/${id}`);
    } catch (e) {
      setFailure(messageOf(e));
      setSending(false);
    }
  }

  return (
    <form ref={form} className={styles.form} onSubmit={submit} noValidate>
      <section className={`${ui.sheet} ${styles.part}`} aria-labelledby="who">
        <h2 id="who">{t.who}</h2>
        <Field label={t.title} {...bind("title")} placeholder={t.titleExample} autoComplete="off" />
        <Field
          label={t.group}
          {...bind("group")}
          multiline
          rows={3}
          placeholder={t.groupExample}
        />
        <div className={styles.pair}>
          <Field label={t.ageFrom} {...bind("ageFrom")} type="number" inputMode="numeric" min={5} max={110} />
          <Field label={t.ageTo} {...bind("ageTo")} type="number" inputMode="numeric" min={5} max={110} />
        </div>
        <div className={styles.columns}>
          <Field label={t.interests} hint={t.interestsHint} {...bind("interests")} multiline rows={2} placeholder={t.interestsExample} />
          <Field label={t.avoid} {...bind("avoid")} multiline rows={2} placeholder={t.avoidExample} />
        </div>
        <fieldset className={styles.choices}>
          <legend className={ui.label}>{t.difficulty}</legend>
          {LEVELS.map((value) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name="difficulty" checked={values.difficulty === value} onChange={() => set("difficulty")(value)} />
              <span><strong>{t.levels[value][0]}</strong><span className={ui.hint}>{t.levels[value][1]}</span></span>
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.choices}>
          <legend className={ui.label}>{t.language}</legend>
          {(["pl", "en"] as const).map((value) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name="language" checked={values.language === value} onChange={() => set("language")(value)} />
              <strong>{t.languages[value]}</strong>
            </label>
          ))}
        </fieldset>
      </section>

      <section className={`${ui.sheet} ${styles.evening}`} aria-labelledby="what">
        <h2 id="what">{t.what}</h2>
        <div className={styles.steppers}>
          <Stepper label={t.categoryCount} {...bind("categoryCount")} min={1} max={12} />
          <Stepper label={t.musicCount} {...bind("musicCount")} min={0} max={12} />
          <Stepper label={t.filmCount} {...bind("filmCount")} min={0} max={12} />
          <Stepper label={t.questionsPerCategory} {...bind("questionsPerCategory")} min={3} max={8} />
        </div>
        <Preview values={values} />
        {failure && <p className={ui.error} role="alert">{strings.message(failure)}</p>}
        {tried && !checked.setup && <p className={ui.error} role="alert">{t.fix}</p>}
        <button className={ui.primary} disabled={sending}>{sending ? strings.sending : t.submit}</button>
      </section>
    </form>
  );
}

function Stepper({ label, value, onValue, error, min, max }: { label: string; value: string; onValue: (v: string) => void; error?: string; min: number; max: number }) {
  const t = useStrings().setup;
  const id = useId();
  const n = toNumber(value);
  const step = (by: number) => onValue(String(Number.isFinite(n) ? Math.min(max, Math.max(min, n + by)) : min));
  return (
    <div className={styles.count}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      <div className={styles.stepper}>
        <button type="button" className={ui.button} aria-label={t.fewer(label)} disabled={n <= min} onClick={() => step(-1)}>−</button>
        <input
          id={id} className={ui.input} type="number" inputMode="numeric" min={min} max={max} value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="button" className={ui.button} aria-label={t.more(label)} disabled={n >= max} onClick={() => step(1)}>+</button>
      </div>
      {error && <span className={ui.fieldError} id={`${id}-error`}>{error}</span>}
    </div>
  );
}

function Preview({ values }: { values: Values }) {
  const strings = useStrings();
  const t = strings.setup;
  const [total, music, film, questions] = [values.categoryCount, values.musicCount, values.filmCount, values.questionsPerCategory].map(toNumber);
  const fits =
    [total, music, film, questions].every(Number.isInteger) &&
    total >= 1 && total <= 12 && music >= 0 && film >= 0 && music + film <= total && questions >= 3 && questions <= 8;

  // Toss down only the mats that a change of the counts has added or turned into another kind.
  const root = useRef<HTMLDivElement>(null);
  const laid = useRef<(string | null)[]>(null);
  useLayoutEffect(() => {
    const mats = [...(root.current?.querySelectorAll('[role="img"]') ?? [])];
    const names = mats.map((mat) => mat.getAttribute("aria-label"));
    const before = laid.current;
    laid.current = names;
    const changed = before ? mats.filter((_, i) => names[i] !== before[i]) : [];
    if (changed.length) return play(changed, { ...toss, delay: (_: unknown, i = 0) => Math.min(i, 6) * 30 });
  }, [fits, total, music, film]);

  if (!fits) return <p className={ui.notice}>{t.noPreview}</p>;

  // Spreads music and film through the evening; the agent sets the final order.
  const special: CategoryKind[] = [];
  for (let i = 0; i < Math.max(music, film); i++) {
    if (i < music) special.push("music");
    if (i < film) special.push("film");
  }
  const kinds: CategoryKind[] = Array.from({ length: total }, () => "text");
  special.forEach((kind, i) => (kinds[Math.floor(((i + 0.5) * total) / special.length)] = kind));

  const rounds = roundsOf(kinds);
  const minutes = Math.round((total * questions * 2 + rounds.length * 5) / 5) * 5;
  const length = minutes < 60 ? t.minutes(minutes) : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  return (
    <div ref={root} className={styles.preview} aria-live="polite">
      <ol className={styles.rounds}>
        {rounds.map((round, r) => (
          <li key={r}>
            <span className={styles.roundName}>{strings.round(r + 1)}</span>
            <span className={styles.mats}>
              {round.map((kind, i) => <Mat key={i} index={r * CATEGORIES_PER_ROUND + i} kind={kind} size="small" />)}
            </span>
          </li>
        ))}
      </ol>
      <p><strong>{t.about(length)}</strong> {t.forQuestions(total * questions)}</p>
    </div>
  );
}

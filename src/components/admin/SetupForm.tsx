"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { CATEGORIES_PER_ROUND, SetupSchema, type CategoryKind, type Setup } from "@/lib/types";
import { roundsOf } from "@/lib/deck";
import { api, messageOf } from "./api";
import { Field } from "./Field";
import { Mat } from "./Mat";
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

const MESSAGES: Errors = {
  title: "Give the quiz a title of up to 80 characters.",
  group: "Say who's playing, in up to 2000 characters.",
  interests: "Keep this under 1000 characters.",
  avoid: "Keep this under 1000 characters.",
  ageFrom: "Enter an age from 5 to 110.",
  ageTo: "Enter an age from 5 to 110.",
  categoryCount: "Choose 1 to 12 categories.",
  musicCount: "Choose 0 to 12 music categories.",
  filmCount: "Choose 0 to 12 film categories.",
  questionsPerCategory: "Choose 3 to 8 questions.",
};

const LEVELS = [
  ["easy", "Easy", "Most teams get 4 of 5."],
  ["medium", "Medium", "Most teams get 3 of 5."],
  ["hard", "Hard", "Most teams get 2 of 5."],
] as const;

const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

function validate(values: Values): { setup?: Setup; errors: Errors } {
  const candidate = { ...values, ...Object.fromEntries(NUMBERS.map((key) => [key, toNumber(values[key])])) };
  const result = SetupSchema.safeParse(candidate);
  if (result.success) return { setup: result.data, errors: {} };
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof Setup;
    errors[key] ??= issue.code === "custom" ? issue.message : MESSAGES[key];
  }
  return { errors };
}

export function SetupForm({ from }: { from: Setup | null }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => {
    const start = from ?? DEFAULTS;
    return { ...start, ...(Object.fromEntries(NUMBERS.map((key) => [key, String(start[key])])) as Record<NumberKey, string>) };
  });
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const checked = validate(values);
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
        <h2 id="who">Who’s playing</h2>
        <Field label="Quiz title" {...bind("title")} placeholder="Friday night at Ola’s" autoComplete="off" />
        <Field
          label="The group"
          {...bind("group")}
          multiline
          rows={4}
          placeholder="Ten friends from university, now mostly teachers and programmers. We meet at Marta's flat before Christmas. Two of them moved from Gdańsk, everyone grew up with 90s cartoons."
        />
        <div className={styles.pair}>
          <Field label="Youngest age" {...bind("ageFrom")} type="number" inputMode="numeric" min={5} max={110} />
          <Field label="Oldest age" {...bind("ageTo")} type="number" inputMode="numeric" min={5} max={110} />
        </div>
        <Field label="What they know and like" hint="A few questions lean on this. The rest stays general." {...bind("interests")} multiline rows={2} placeholder="Mountain hiking, board games, TV series" />
        <Field label="What to avoid" {...bind("avoid")} multiline rows={2} placeholder="Football, politics" />
        <fieldset className={styles.choices}>
          <legend className={ui.label}>Difficulty</legend>
          {LEVELS.map(([value, name, meaning]) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name="difficulty" checked={values.difficulty === value} onChange={() => set("difficulty")(value)} />
              <span><strong>{name}</strong><span className={ui.hint}>{meaning}</span></span>
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.choices}>
          <legend className={ui.label}>Language of the questions</legend>
          {([["pl", "Polish"], ["en", "English"]] as const).map(([value, name]) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name="language" checked={values.language === value} onChange={() => set("language")(value)} />
              <strong>{name}</strong>
            </label>
          ))}
        </fieldset>
      </section>

      <section className={`${ui.sheet} ${styles.part}`} aria-labelledby="what">
        <h2 id="what">What’s in it</h2>
        <div className={styles.steppers}>
          <Stepper label="Categories" {...bind("categoryCount")} min={1} max={12} />
          <Stepper label="Of which music" {...bind("musicCount")} min={0} max={12} />
          <Stepper label="Of which film" {...bind("filmCount")} min={0} max={12} />
          <Stepper label="Questions per category" {...bind("questionsPerCategory")} min={3} max={8} />
        </div>
        <Preview values={values} />
      </section>

      {failure && <p className={ui.error} role="alert">{failure}</p>}
      {tried && !checked.setup && <p className={ui.error} role="alert">Fix the fields marked above, then try again.</p>}
      <div>
        <button className={ui.primary} disabled={sending}>{sending ? "Sending…" : "Write the quiz"}</button>
      </div>
    </form>
  );
}

function Stepper({ label, value, onValue, error, min, max }: { label: string; value: string; onValue: (v: string) => void; error?: string; min: number; max: number }) {
  const id = useId();
  const n = toNumber(value);
  const step = (by: number) => onValue(String(Number.isFinite(n) ? Math.min(max, Math.max(min, n + by)) : min));
  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      <div className={styles.stepper}>
        <button type="button" className={ui.button} aria-label={`Fewer: ${label}`} disabled={n <= min} onClick={() => step(-1)}>−</button>
        <input
          id={id} className={ui.input} type="number" inputMode="numeric" min={min} max={max} value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="button" className={ui.button} aria-label={`More: ${label}`} disabled={n >= max} onClick={() => step(1)}>+</button>
      </div>
      {error && <span className={ui.fieldError} id={`${id}-error`}>{error}</span>}
    </div>
  );
}

function Preview({ values }: { values: Values }) {
  const [total, music, film, questions] = [values.categoryCount, values.musicCount, values.filmCount, values.questionsPerCategory].map(toNumber);
  const fits =
    [total, music, film, questions].every(Number.isInteger) &&
    total >= 1 && total <= 12 && music >= 0 && film >= 0 && music + film <= total && questions >= 3 && questions <= 8;
  if (!fits) return <p className={ui.notice}>The preview appears once the numbers add up.</p>;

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
  const length = minutes < 60 ? `${minutes} minutes` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  return (
    <div className={styles.preview} aria-live="polite">
      <ol className={styles.rounds}>
        {rounds.map((round, r) => (
          <li key={r}>
            <span className={styles.roundName}>Round {r + 1}</span>
            <span className={styles.mats}>
              {round.map((kind, i) => <Mat key={i} index={r * CATEGORIES_PER_ROUND + i} kind={kind} size="small" />)}
            </span>
          </li>
        ))}
      </ol>
      <p><strong>About {length}</strong> for {total * questions} questions. Teams swap cards and mark each other after every round.</p>
    </div>
  );
}

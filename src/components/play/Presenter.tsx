"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from "react";
import { useDissolve } from "@/components/motion/dissolve";
import { play, thump } from "@/components/motion/motion";
import { openScores } from "@/components/ScoresLink";
import { useScores } from "@/components/useScores";
import { buildDeck, clamp, next, positionKey, previous, type Position, type Slide } from "@/lib/deck";
import { NO_SCORES } from "@/lib/scores";
import type { Quiz } from "@/lib/types";
import { Icon, type IconName } from "./Icon";
import { SlideView } from "./Slides";
import { stringsFor, typeset, type Strings } from "./strings";
import styles from "./presenter.module.css";

type Panel = "overview" | "help" | null;
const START: Position = { slide: 0, step: 0 };

export function Presenter({ quiz }: { quiz: Quiz }) {
  const t = stringsFor(quiz.setup.language);
  const shown = useMemo(() => typeset(quiz), [quiz]);
  const deck = useMemo(() => buildDeck(shown), [shown]);
  const storageKey = positionKey(quiz.id);
  // Null until the remembered position is read, which only the browser can do.
  const [saved, setPos] = useState<Position | null>(null);
  const pos = saved ?? START;
  const slide = deck[pos.slide];
  // From the marking on: points may be sent in before the results slide is reached.
  const [scores] = useScores(quiz.id, quiz.scores ?? NO_SCORES, slide.type === "answers" || slide.type === "scores");
  const [panel, setPanel] = useState<Panel>(null);
  const [timer, setTimer] = useState<number | null>(null);
  const [awake, setAwake] = useState(false);
  const root = useRef<HTMLElement>(null);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef<{ x: number; y: number }>(null);

  const forward = () => setPos((p) => next(deck, p ?? START));
  const back = () => setPos((p) => previous(deck, p ?? START));
  const jump = (slide: number) => {
    setPos({ slide, step: 0 });
    setPanel(null);
  };
  const toggleTimer = () => setTimer((s) => (s === null ? 60 : null));
  const toggleClip = () => {
    const clip = root.current?.querySelector<HTMLButtonElement>('[data-clip][data-playing="true"]') ?? root.current?.querySelector<HTMLButtonElement>("[data-clip]");
    clip?.click();
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  useEffect(() => {
    let stored: Position = START;
    try {
      stored = JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? START;
    } catch {
      // Unreadable or blocked storage: start from the beginning.
    }
    setPos(clamp(deck, stored));
  }, [deck, storageKey]);

  useEffect(() => {
    if (!saved) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      // Not remembering the position is harmless.
    }
  }, [saved, storageKey]);

  const { stage, canvas } = useDissolve(saved?.slide ?? null);
  const clock = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (timer !== null && timer <= 10) return play(clock.current, thump);
  }, [timer]);

  useEffect(() => {
    if (timer === null) return;
    // "Time!" lingers for a few seconds, then the clock goes away.
    const tick = setTimeout(() => setTimer(timer > -5 ? timer - 1 : null), 1000);
    return () => clearTimeout(tick);
  }, [timer]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const onControl = e.target instanceof Element && e.target.closest("button, a");
      if (onControl && (e.key === " " || e.key === "Enter")) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      let action: (() => void) | undefined;
      if (key === "Escape") action = () => setPanel((p) => (p ? null : "overview"));
      else if (key === "g") action = () => setPanel((p) => (p === "overview" ? null : "overview"));
      else if (key === "?") action = () => setPanel((p) => (p === "help" ? null : "help"));
      else if (key === "f") action = toggleFullscreen;
      else if (panel) return;
      else if (["ArrowRight", "PageDown", " ", "Enter"].includes(key)) action = forward;
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(key)) action = back;
      else if (key === "p" || key === "k") action = toggleClip;
      else if (key === "t") action = toggleTimer;
      else if (key === "r") action = () => openScores(quiz.id);

      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => () => clearTimeout(idle.current), []);

  const wake = () => {
    setAwake(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setAwake(false), 2500);
  };

  const onClick = (e: MouseEvent) => {
    const target = e.target as Element;
    // A mouse click must not leave focus behind, or the next Space would press the same button again.
    const button = target.closest("button");
    if (button && e.detail > 0) button.blur();
    if (!panel && !target.closest("button, a, [data-noadvance]")) forward();
  };
  const onTouchStart = (e: TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current || panel) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? forward : back)();
  };

  const upcoming = deck.slice(pos.slide + 1).find((s) => s.type === "question" && s.question.media?.provider === "itunes");
  const preload = upcoming?.type === "question" && upcoming.question.media?.provider === "itunes" ? upcoming.question.media.audioUrl : null;

  const control = (name: IconName, label: string, action: () => void) => (
    <button type="button" onClick={action} aria-label={label} title={label}>
      <Icon name={name} />
    </button>
  );

  return (
    <main
      ref={root}
      lang={quiz.setup.language}
      className={`${styles.root} ${awake || panel ? "" : styles.idle}`}
      onClick={onClick}
      onPointerMove={wake}
      onPointerDown={wake}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div ref={stage} className={styles.stage} data-slide={slide.type} data-position={`${pos.slide}.${pos.step}`} data-ready={saved !== null}>
        <SlideView key={pos.slide} slide={slide} step={pos.step} quiz={shown} scores={scores} t={t} />
      </div>
      <canvas ref={canvas} className={styles.dissolve} hidden />
      {preload && <audio key={preload} src={preload} preload="auto" />}

      {timer !== null && (
        <div ref={clock} className={`${styles.timer} ${timer <= 10 ? styles.urgent : ""}`} role="timer">
          {timer > 0 ? timer : t.timeUp}
        </div>
      )}

      <nav className={`${styles.controls} ${awake ? styles.visible : ""}`} data-noadvance>
        {control("back", t.back, back)}
        {control("forward", t.forward, forward)}
        {control("timer", t.timer, toggleTimer)}
        {control("scores", t.scoresPanel, () => openScores(quiz.id))}
        {control("overview", t.overview, () => setPanel("overview"))}
        {control("fullscreen", t.fullscreen, toggleFullscreen)}
        {control("help", t.help, () => setPanel("help"))}
      </nav>

      {panel && (
        <div className={styles.veil} data-noadvance onClick={(e) => e.target === e.currentTarget && setPanel(null)}>
          <div className={styles.panel} role="dialog" aria-modal="true" aria-label={panel === "help" ? t.help : t.overview}>
            <header>
              <h2>{panel === "help" ? t.help : t.overview}</h2>
              {control("close", t.close, () => setPanel(null))}
            </header>
            {panel === "help" ? <Shortcuts t={t} /> : <Overview deck={deck} current={pos.slide} jump={jump} quizId={quiz.id} t={t} />}
          </div>
        </div>
      )}
    </main>
  );
}

function Shortcuts({ t }: { t: Strings }) {
  return (
    <dl className={styles.shortcuts}>
      {t.shortcuts.map(([keys, what]) => (
        <div key={keys}>
          <dt>{keys}</dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

function Overview({ deck, current, jump, quizId, t }: { deck: Slide[]; current: number; jump: (slide: number) => void; quizId: string; t: Strings }) {
  const entries = deck.flatMap((s, index) => {
    if (s.type === "intro") return [{ index, label: t.start }];
    if (s.type === "rules") return [{ index, label: t.rulesTitle }];
    if (s.type === "category") return [{ index, label: `${s.categoryIndex + 1}. ${s.category.title}` }];
    if (s.type === "swap") return [{ index, label: `${t.marking_}, ${t.round(s.round).toLocaleLowerCase()}` }];
    if (s.type === "scores") return [{ index, label: t.results(s.round) }];
    if (s.type === "tiebreaker") return [{ index, label: t.tiebreaker }];
    if (s.type === "end") return [{ index, label: t.end }];
    return [];
  });
  const active = entries.findLast((e) => e.index <= current);
  return (
    <>
      <ul className={styles.entries}>
        {entries.map((entry) => (
          <li key={entry.index}>
            <button type="button" aria-current={entry === active} onClick={() => jump(entry.index)}>
              {entry.label}
            </button>
          </li>
        ))}
      </ul>
      <a href={`/quiz/${quizId}`}>{t.admin}</a>
    </>
  );
}

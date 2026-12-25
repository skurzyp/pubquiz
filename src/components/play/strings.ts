import type { CategoryKind, Quiz, Setup } from "@/lib/types";

type Forms = Partial<Record<Intl.LDMLPluralRule, string>>;

export function counter(locale: string, forms: Forms) {
  const rules = new Intl.PluralRules(locale);
  return (n: number) => `${n} ${forms[rules.select(n)] ?? forms.other}`;
}

const en = {
  /** Up to how many characters a question is short, medium and long. Sets its size on the slide, see length.ts. */
  promptLimits: [100, 180, 260] as readonly [number, number, number],
  kinds: { text: "Questions", music: "Music", film: "Film" } satisfies Record<CategoryKind, string>,
  categories: counter("en", { one: "category", other: "categories" }),
  questions: counter("en", { one: "question", other: "questions" }),
  ready: "Grab a card and a pen. We're about to start.",
  rulesTitle: "House rules",
  rules: [
    "Write your answers on the card.",
    "One point for every correct answer.",
    "A surname is enough unless the question asks for more.",
    "Phones away.",
    "After three categories you swap cards.",
    "The host has the final word.",
  ],
  categoryOf: (n: number, of: number) => `Category ${n} of ${of}`,
  round: (n: number) => `Round ${n}`,
  of: (n: number) => `of ${n}`,
  recapHint: "Last chance to write it down.",
  pensDown: "Pens down",
  swap: "Swap cards with the next table.",
  marking: (list: string) => `We're marking ${list}.`,
  alsoAccept: (list: string) => `Also accept: ${list}`,
  scoresTitle: "Count the points",
  scores: "Hand the cards back. Results get read out loud.",
  break: (round: number) => `Then a short break before round ${round}.`,
  finale: "That was the last round. Who takes it?",
  tiebreaker: "Tie-break",
  closest: "Only if teams are level. The closest number wins.",
  thanks: "Thanks for playing!",
  applause: "A big round of applause for the winners.",
  hostClip: { itunes: "The host plays this one.", youtube: "The host shows this one.", none: "The host reads or plays this one." },
  clipFailed: "The clip won't load.",
  play: "Play",
  pause: "Pause",
  replay: "Play from the start",
  timeUp: "Time!",
  back: "Back",
  forward: "Next",
  timer: "60 second timer",
  overview: "Overview",
  fullscreen: "Full screen",
  help: "Keyboard shortcuts",
  close: "Close",
  start: "Start",
  marking_: "Marking",
  end: "The end",
  admin: "Back to the quiz editor",
  shortcuts: [
    ["Right, Space, Enter", "Next"],
    ["Left, Backspace", "Back"],
    ["P or K", "Play or pause the clip"],
    ["T", "Start or stop the timer"],
    ["F", "Full screen"],
    ["G or Esc", "Overview"],
    ["?", "This help"],
  ],
  card: {
    team: "Team name",
    markedBy: "Marked by",
    total: "Total",
    points: "Points",
    tiebreaker: "Tie-break, write a number",
  },
};

const pl: typeof en = {
  promptLimits: [85, 155, 225],
  kinds: { text: "Pytania", music: "Muzyka", film: "Film" },
  categories: counter("pl", { one: "kategoria", few: "kategorie", many: "kategorii" }),
  questions: counter("pl", { one: "pytanie", few: "pytania", many: "pytań" }),
  ready: "Bierzcie karty i długopisy. Zaraz zaczynamy.",
  rulesTitle: "Zasady lokalu",
  rules: [
    "Odpowiedzi wpisujecie na kartę.",
    "Każda dobra odpowiedź to jeden punkt.",
    "Samo nazwisko wystarczy, chyba że pytanie mówi inaczej.",
    "Telefony chowamy.",
    "Po trzech kategoriach wymieniacie się kartami.",
    "Ostatnie słowo należy do prowadzącego.",
  ],
  categoryOf: (n, of) => `Kategoria ${n} z ${of}`,
  round: (n) => `Runda ${n}`,
  of: (n) => `z ${n}`,
  recapHint: "Ostatnia chwila na dopisanie.",
  pensDown: "Długopisy w dół",
  swap: "Wymieńcie się kartami z sąsiednim stolikiem.",
  marking: (list) => `Sprawdzamy: ${list}.`,
  alsoAccept: (list) => `Uznajemy też: ${list}`,
  scoresTitle: "Liczymy punkty",
  scores: "Oddajcie karty. Wyniki czytamy na głos.",
  break: (round) => `Potem chwila przerwy i runda ${round}.`,
  finale: "To była ostatnia runda. Kto dziś wygrywa?",
  tiebreaker: "Dogrywka",
  closest: "Tylko przy remisie. Wygrywa najbliższa liczba.",
  thanks: "Dzięki za grę!",
  applause: "Wielkie brawa dla zwycięzców.",
  hostClip: { itunes: "To nagranie puszcza prowadzący.", youtube: "Tę scenę pokazuje prowadzący.", none: "To czyta lub puszcza prowadzący." },
  clipFailed: "Nagranie nie chce się wczytać.",
  play: "Odtwórz",
  pause: "Pauza",
  replay: "Od początku",
  timeUp: "Czas!",
  back: "Wstecz",
  forward: "Dalej",
  timer: "Minutnik na 60 sekund",
  overview: "Spis slajdów",
  fullscreen: "Pełny ekran",
  help: "Skróty klawiszowe",
  close: "Zamknij",
  start: "Początek",
  marking_: "Sprawdzanie",
  end: "Koniec",
  admin: "Wróć do edycji quizu",
  shortcuts: [
    ["Strzałka w prawo, spacja, Enter", "Dalej"],
    ["Strzałka w lewo, Backspace", "Wstecz"],
    ["P lub K", "Odtwarzanie i pauza"],
    ["T", "Minutnik"],
    ["F", "Pełny ekran"],
    ["G lub Esc", "Spis slajdów"],
    ["?", "Ta pomoc"],
  ],
  card: {
    team: "Nazwa drużyny",
    markedBy: "Sprawdza drużyna",
    total: "Razem",
    points: "Punkty",
    tiebreaker: "Dogrywka, wpiszcie liczbę",
  },
};

export type Strings = typeof en;
export const stringsFor = (language: Setup["language"]): Strings => (language === "pl" ? pl : en);
export const listOf = (language: Setup["language"], items: string[]) => new Intl.ListFormat(language).format(items);

/** Polish typography: a one-letter word never ends a line. */
export const tie = (text: string) => text.replace(/(?<=^|[\s(„"])([aiouwz])\s+/gi, "$1\u00a0");

export function typeset(quiz: Quiz): Quiz {
  return {
    ...quiz,
    setup: { ...quiz.setup, title: tie(quiz.setup.title) },
    categories: quiz.categories.map((c) => ({
      ...c,
      title: tie(c.title),
      blurb: tie(c.blurb),
      questions: c.questions.map((q) => ({ ...q, prompt: tie(q.prompt), funFact: tie(q.funFact) })),
    })),
    tiebreaker: quiz.tiebreaker && { ...quiz.tiebreaker, prompt: tie(quiz.tiebreaker.prompt), funFact: tie(quiz.tiebreaker.funFact) },
  };
}

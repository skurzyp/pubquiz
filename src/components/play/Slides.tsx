import { useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { Pint } from "@/components/admin/Pint";
import { rollMat } from "@/components/motion/motion";
import { useReveal } from "@/components/motion/useReveal";
import type { Slide } from "@/lib/deck";
import { ScoresLink } from "@/components/ScoresLink";
import { matFor } from "@/lib/mats";
import { isScored } from "@/lib/scores";
import type { Category, Question, Quiz, Scores } from "@/lib/types";
import { Fit } from "./Fit";
import { Icon, type IconName } from "./Icon";
import { lengthOf, type Length } from "./length";
import { AudioClip, Clip } from "./Media";
import { Standings } from "./Standings";
import { listOf, tie, type Strings } from "./strings";
import styles from "./slides.module.css";

/** `shade` and `textShade` are the inks dithered into the other two. */
interface Ground {
  ground: string;
  shade: string;
  text: string;
  textShade: string;
}
const INK: Ground = { ground: "var(--ink)", shade: "var(--ink-shade)", text: "var(--paper)", textShade: "var(--line)" };
const PAPER: Ground = { ground: "var(--paper)", shade: "var(--line)", text: "var(--ink)", textShade: "var(--ink-shade)" };

/** A full slide. Everything inside is sized from the box it is given. */
function Frame({ colours, layout, length, children }: { colours: Ground; layout: string; length?: Length; children: ReactNode }) {
  return (
    <section className={styles.slide} style={{ "--ground": colours.ground, "--shade": colours.shade, "--on": colours.text, "--on-shade": colours.textShade } as CSSProperties}>
      <div className={`${styles.canvas} ${layout}`} data-length={length}>{children}</div>
    </section>
  );
}

function Mat({ ref, className, children }: { ref?: Ref<HTMLDivElement>; className: string; children: ReactNode }) {
  return (
    <div ref={ref} className={`${styles.mat} ${className}`}>
      <div className={styles.matFace}>{children}</div>
    </div>
  );
}

const kindIcon = (category: Category): IconName | null => (category.kind === "text" ? null : category.kind);

function CategorySlide({ category, index, count, round, t, still }: { category: Category; index: number; count: number; round: number; t: Strings; still?: boolean }) {
  const icon = kindIcon(category);
  return (
    <Frame colours={matFor(index)} layout={styles.category}>
      <Mat ref={still ? undefined : rollMat} className={styles.categoryMat}>
        <span className={styles.matNumber}>{index + 1}</span>
        <span className={styles.matLine}>
          {icon && <Icon name={icon} />}
          {t.kinds[category.kind]}
        </span>
      </Mat>
      <Fit className={styles.titleBox}>
        <h1>{category.title}</h1>
        <p className={styles.sub}>{category.blurb}</p>
      </Fit>
      <p className={styles.foot}>
        {t.categoryOf(index + 1, count)}, {t.round(round).toLocaleLowerCase()}
      </p>
    </Frame>
  );
}

function QuestionSlide({ category, categoryIndex, question, questionIndex, t }: { category: Category; categoryIndex: number; question: Question; questionIndex: number; t: Strings }) {
  const interactive = category.kind !== "text";
  const video = question.media?.provider === "youtube";
  return (
    <Frame colours={matFor(categoryIndex)} layout={video ? styles.withVideo : interactive ? styles.withAudio : styles.question} length={lengthOf(question.prompt, t.promptLimits)}>
      <Mat className={styles.questionMat}>
        <span className={styles.matNumber}>{questionIndex + 1}</span>
        <span className={styles.matLine}>{t.of(category.questions.length)}</span>
      </Mat>
      <div className={styles.body}>
        <Fit className={styles.promptBox}>
          <p className={styles.prompt}>{question.prompt}</p>
        </Fit>
        {interactive && (
          <div className={styles.media}>
            <Clip media={question.media} kind={category.kind} t={t} />
          </div>
        )}
      </div>
      <p className={styles.foot}>{category.title}</p>
    </Frame>
  );
}

function Recap({ category, categoryIndex, t }: { category: Category; categoryIndex: number; t: Strings }) {
  const videos = category.questions.filter((q) => q.media?.provider === "youtube");
  const [videoId, setVideoId] = useState(videos[0]?.id);
  const video = videos.find((q) => q.id === videoId);
  return (
    <Frame colours={matFor(categoryIndex)} layout={`${styles.recap} ${video ? styles.recapWithVideo : ""}`}>
      <header className={styles.recapHead}>
        <h1>{category.title}</h1>
        <p>{t.recapHint}</p>
      </header>
      <Fit className={styles.recapBox}>
        <ol className={styles.rows}>
          {category.questions.map((q, i) => (
            <li key={q.id} className={styles.row}>
              <span className={styles.number}>{i + 1}</span>
              <span className={styles.rowText}>{q.prompt}</span>
              {q.media?.provider === "itunes" && <AudioClip media={q.media} t={t} compact />}
              {q.media?.provider === "youtube" && (
                <button type="button" className={styles.pick} aria-pressed={q.id === videoId} aria-label={`${t.play} ${i + 1}`} onClick={() => setVideoId(q.id)}>
                  <Icon name="film" />
                </button>
              )}
            </li>
          ))}
        </ol>
      </Fit>
      {video && (
        <div className={styles.recapVideo}>
          <Clip key={video.id} media={video.media} kind={category.kind} t={t} />
        </div>
      )}
    </Frame>
  );
}

function Answers({ slide, step, count, t }: { slide: Extract<Slide, { type: "answers" }>; step: number; count: number; t: Strings }) {
  const { category, categoryIndex, round } = slide;
  const current = category.questions[step - 1];
  const rows = useRef<HTMLOListElement>(null);
  useReveal(step, () => rows.current!.querySelector(`.${styles.current} .${styles.rowText}`));
  return (
    <Frame colours={matFor(categoryIndex)} layout={styles.answers}>
      <div className={styles.answerSide}>
        <h1>{category.title}</h1>
        <Fit className={styles.answerBox}>
          <ol ref={rows} className={styles.rows}>
            {category.questions.map((q, i) => (
              <li key={q.id} className={`${styles.row} ${i === step - 1 ? styles.current : ""}`}>
                <span className={styles.number}>{i + 1}</span>
                <span className={`${styles.rowText} ${i < step ? "" : styles.hidden}`}>
                  <strong>{q.answer}</strong>
                  {q.accept.length > 0 && <small>{t.alsoAccept(q.accept.join(", "))}</small>}
                </span>
              </li>
            ))}
          </ol>
        </Fit>
      </div>
      <div className={styles.miniSide}>
        <div className={styles.mini}>
          {current ? (
            <QuestionSlide key={current.id} category={category} categoryIndex={categoryIndex} question={current} questionIndex={step - 1} t={t} />
          ) : (
            <CategorySlide category={category} index={categoryIndex} count={count} round={round} t={t} still />
          )}
        </div>
        <Fit className={styles.factBox}>
          <p>{current?.funFact}</p>
        </Fit>
      </div>
    </Frame>
  );
}

/** The plain announcement slides: a big line, a few words and a mat, or the pint when there is no mat. */
function Notice({ colours, matColours, mat, title, foot, children }: { colours: Ground; matColours?: string; mat?: ReactNode; title: string; foot?: string; children: ReactNode }) {
  return (
    <Frame colours={colours} layout={styles.notice}>
      {mat ? <Mat className={`${styles.noticeMat} ${matColours}`}>{mat}</Mat> : <Pint className={styles.pint} pour />}
      <Fit className={styles.titleBox}>
        <h1>{title}</h1>
        {children}
      </Fit>
      {foot && <p className={styles.foot}>{foot}</p>}
    </Frame>
  );
}

/** Hidden until the host steps forward, keeping its room. */
function Reveal({ step, children }: { step: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(step, () => ref.current);
  return (
    <div ref={ref} className={step > 0 ? undefined : styles.hidden}>
      {children}
    </div>
  );
}

export function SlideView({ slide, step, quiz, scores, t }: { slide: Slide; step: number; quiz: Quiz; scores: Scores; t: Strings }) {
  const { language, title } = quiz.setup;
  const count = quiz.categories.length;

  switch (slide.type) {
    case "intro": {
      const questions = quiz.categories.reduce((n, c) => n + c.questions.length, 0);
      return (
        <Notice colours={INK} title={title} foot={`${t.categories(count)}, ${t.questions(questions)}`}>
          <p className={styles.sub}>{tie(t.ready)}</p>
        </Notice>
      );
    }
    case "rules":
      return (
        <Frame colours={PAPER} layout={styles.rules}>
          <Mat className={`${styles.rulesMat} ${styles.cherry}`}>
            <span className={styles.matName}>{t.rulesTitle}</span>
          </Mat>
          <Fit className={styles.rulesBox}>
            <ul>
              {t.rules.map((rule) => (
                <li key={rule}>{tie(rule)}</li>
              ))}
            </ul>
          </Fit>
        </Frame>
      );
    case "category":
      return <CategorySlide category={slide.category} index={slide.categoryIndex} count={count} round={slide.round} t={t} />;
    case "question":
      return <QuestionSlide category={slide.category} categoryIndex={slide.categoryIndex} question={slide.question} questionIndex={slide.questionIndex} t={t} />;
    case "recap":
      return <Recap category={slide.category} categoryIndex={slide.categoryIndex} t={t} />;
    case "swap":
      return (
        <Notice colours={INK} matColours={styles.sky} title={t.pensDown} foot={t.round(slide.round)} mat={<Icon name="swap" className={styles.matIcon} />}>
          <p className={styles.sub}>{tie(t.swap)}</p>
          <p className={styles.detail}>{tie(t.marking(listOf(language, slide.categories.map((c) => c.title))))}</p>
        </Notice>
      );
    case "answers":
      return <Answers slide={slide} step={step} count={count} t={t} />;
    case "scores":
      if (isScored(slide.categories, scores))
        return (
          <Frame colours={INK} layout="">
            <Standings categories={quiz.categories} scores={scores} round={slide.round} isLast={slide.isLast} hasTiebreaker={quiz.tiebreaker !== null} t={t} />
          </Frame>
        );
      return (
        <Notice
          colours={INK}
          matColours={slide.isLast ? styles.cherry : styles.lager}
          title={t.scoresTitle}
          foot={t.round(slide.round)}
          mat={<span className={styles.matNumber}>{slide.round}</span>}
        >
          <p className={styles.sub}>{tie(t.scores)}</p>
          <ScoresLink quizId={quiz.id} className={styles.enterScores}>{t.enterScores}</ScoresLink>
          <p className={styles.detail}>{slide.isLast ? t.finale : t.break(slide.round + 1)}</p>
        </Notice>
      );
    case "tiebreaker":
    case "tiebreaker-answer": {
      const { prompt, answer, funFact } = slide.tiebreaker;
      const asking = slide.type === "tiebreaker";
      return (
        <Frame colours={matFor(2)} layout={styles.question} length={asking ? lengthOf(prompt, t.promptLimits) : "long"}>
          <Mat className={styles.questionMat}>
            <span className={styles.matNumber}>?</span>
            <span className={`${styles.matLine} ${styles.matWord}`}>{t.tiebreaker}</span>
          </Mat>
          <div className={styles.body}>
            <Fit className={styles.promptBox}>
              <p className={asking ? styles.prompt : styles.asked}>{prompt}</p>
              {!asking && (
                <Reveal step={step}>
                  <p className={styles.bigAnswer}>{answer}</p>
                  <p className={styles.asked}>{funFact}</p>
                </Reveal>
              )}
            </Fit>
          </div>
          <p className={styles.foot}>{t.closest}</p>
        </Frame>
      );
    }
    case "end":
      return (
        <Notice colours={matFor(1)} matColours={styles.lager} title={t.thanks} foot={title} mat={<span className={styles.matName}>Homemade Pub Quiz</span>}>
          <p className={styles.sub}>{t.applause}</p>
        </Notice>
      );
  }
}

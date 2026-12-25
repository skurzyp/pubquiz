"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Category } from "@/lib/types";
import { useStrings } from "./Language";
import { Mat } from "./Mat";
import styles from "./review.module.css";

/** Follows the reader down the page: one mat per category, and the next step for the whole quiz. */
export function ReviewNav({ categories, lang, onGo, children }: { categories: Category[]; lang: string; onGo: (categoryId: string) => void; children: ReactNode }) {
  const t = useStrings();
  const [current, setCurrent] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const passed = categories.filter((c) => {
        const box = document.getElementById(`c-${c.id}`)?.getBoundingClientRect();
        // No height: inside a folded round.
        return box && box.height > 0 && box.top < 160;
      });
      setCurrent(passed.at(-1)?.id ?? null);
    };
    const schedule = () => { frame ||= requestAnimationFrame(measure); };
    schedule();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    // Folding moves everything below it without a scroll.
    const folding = new ResizeObserver(schedule);
    folding.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      folding.disconnect();
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    };
  }, [categories]);

  // On a narrow screen the row of mats scrolls sideways; keep the current one in view.
  useEffect(() => {
    const row = list.current;
    const mat = row?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (row && mat) row.scrollLeft = mat.offsetLeft - (row.clientWidth - mat.offsetWidth) / 2;
  }, [current]);

  return (
    <div className={styles.nav}>
      <nav aria-label={t.home.categories}>
        <ol ref={list}>
          {categories.map((category, i) => {
            const noClip = category.kind !== "text" && category.questions.some((q) => !q.media);
            const name = `${i + 1}. ${category.title}${noClip ? `, ${t.question.noClip}` : ""}`;
            return (
              <li key={category.id}>
                <a href={`#c-${category.id}`} onClick={() => onGo(category.id)} aria-label={name} title={name} aria-current={current === category.id ? "true" : undefined}>
                  <Mat index={i} kind={category.kind} size="tiny" />
                  {noClip && <span className={styles.flag} aria-hidden="true">!</span>}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
      <span className={styles.here} lang={lang} aria-hidden="true">{categories.find((c) => c.id === current)?.title}</span>
      {children}
    </div>
  );
}

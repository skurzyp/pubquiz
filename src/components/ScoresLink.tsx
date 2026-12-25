"use client";

import type { ReactNode } from "react";

const urlOf = (quizId: string) => `/quiz/${quizId}/scores`;

/**
 * Opens the scores panel in a window of its own, so that it can be moved off the big screen, or brings
 * the open one to the front with whatever is typed in it. False if the browser doesn't allow it.
 */
export function openScores(quizId: string): boolean {
  const panel = window.open("", `pubquiz-scores-${quizId}`, "popup,width=820,height=860");
  if (!panel) return false;
  if (panel.location.pathname !== urlOf(quizId)) panel.location.href = urlOf(quizId);
  panel.focus();
  return true;
}

export function ScoresLink({ quizId, className, children }: { quizId: string; className?: string; children: ReactNode }) {
  return (
    <a className={className} href={urlOf(quizId)} target="_blank" onClick={(e) => openScores(quizId) && e.preventDefault()}>
      {children}
    </a>
  );
}

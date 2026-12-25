"use client";

import { useState } from "react";
import { useStrings } from "./Language";
import ui from "./ui.module.css";

/** A destructive action that asks once, in place, before it happens. */
export function ConfirmButton({ label, question, confirm, onConfirm, disabled, className = ui.quiet, name }: {
  label: string;
  question: string;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
  /** Accessible name when the visible label alone is ambiguous. */
  name?: string;
}) {
  const t = useStrings();
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className={className} disabled={disabled} aria-label={name} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  return (
    <span className={ui.notice} role="group" aria-label={question} style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", color: "var(--ink)" }}>
      <strong>{question}</strong>
      <button type="button" className={ui.danger} onClick={() => { setAsking(false); onConfirm(); }}>{confirm}</button>
      <button type="button" className={ui.button} autoFocus onClick={() => setAsking(false)}>{t.cancel}</button>
    </span>
  );
}

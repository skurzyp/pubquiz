"use client";

import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import ui from "./ui.module.css";

type Props = {
  label: string;
  value: string;
  onValue: (value: string) => void;
  hint?: string;
  error?: string;
  multiline?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">;

export function Field({ label, value, onValue, hint, error, multiline, ...rest }: Props) {
  const id = useId();
  const Control = multiline ? "textarea" : "input";
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      {hint && <span className={ui.hint} id={`${id}-hint`}>{hint}</span>}
      <Control
        {...rest}
        id={id}
        className={ui.input}
        value={value}
        onChange={(event) => onValue(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
      />
      {error && <span className={ui.fieldError} id={`${id}-error`}>{error}</span>}
    </div>
  );
}

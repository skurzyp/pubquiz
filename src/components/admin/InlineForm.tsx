"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Field } from "./Field";
import { useStrings } from "./Language";
import { useAction } from "./useAction";
import styles from "./review.module.css";
import ui from "./ui.module.css";

export interface InlineField<K extends string> {
  key: K;
  label: string;
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
  hint?: string;
}

/** Edit in place. Stays open with what was typed when saving fails. */
export function InlineForm<K extends string>({ fields, initial, lang, onSave, onClose, children }: {
  fields: InlineField<K>[];
  initial: Record<K, string>;
  lang: string;
  onSave: (values: Record<K, string>) => Promise<void>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const t = useStrings();
  const [values, setValues] = useState(initial);
  const [tried, setTried] = useState(false);
  const action = useAction();
  const form = useRef<HTMLFormElement>(null);
  const missing = (field: InlineField<K>) => field.required && !values[field.key].trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (fields.some(missing)) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const trimmed = Object.fromEntries(fields.map((f) => [f.key, values[f.key].trim()])) as Record<K, string>;
    if (await action.run(() => onSave(trimmed))) onClose();
  }

  return (
    <form ref={form} className={styles.form} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} noValidate>
      {fields.map((field, i) => (
        <Field
          key={field.key}
          label={field.label}
          hint={field.hint}
          multiline={field.multiline}
          rows={field.multiline ? 2 : undefined}
          maxLength={field.maxLength}
          lang={lang}
          autoFocus={i === 0}
          value={values[field.key]}
          onValue={(value) => setValues((v) => ({ ...v, [field.key]: value }))}
          error={tried && missing(field) ? t.required : undefined}
        />
      ))}
      {children}
      {action.error && <p className={ui.error} role="alert">{t.notSaved(t.message(action.error))}</p>}
      <div className={ui.row}>
        <button className={ui.primary} disabled={action.pending}>{action.pending ? t.saving : t.save}</button>
        <button type="button" className={ui.button} onClick={onClose}>{t.cancel}</button>
      </div>
    </form>
  );
}

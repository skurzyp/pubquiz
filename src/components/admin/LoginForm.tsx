"use client";

import { useState, type FormEvent } from "react";
import { api } from "./api";
import { Field } from "./Field";
import { useStrings } from "./Language";
import { useAction } from "./useAction";
import styles from "./login.module.css";
import ui from "./ui.module.css";

export function LoginForm({ to }: { to: string }) {
  const strings = useStrings();
  const t = strings.login;
  const [password, setPassword] = useState("");
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    // A full load, because the router may remember being sent here from other pages.
    if (await action.run(() => api("/api/login", "POST", { password }))) location.replace(to);
  }

  return (
    <form className={`${ui.sheet} ${styles.form}`} onSubmit={submit}>
      <Field
        label={t.password}
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        value={password}
        onValue={setPassword}
        error={action.error ? strings.message(action.error) : undefined}
      />
      <button className={ui.primary} disabled={action.pending}>{action.pending ? strings.sending : t.submit}</button>
    </form>
  );
}

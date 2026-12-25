"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { printDown } from "@/components/motion/motion";
import { useStrings } from "./Language";
import styles from "./Menu.module.css";
import ui from "./ui.module.css";

/**
 * Occasional actions behind one button. Choosing one closes it, except inside
 * `data-keep-open`, where a ConfirmButton still has a question to ask.
 */
export function Menu({ name, className = ui.quiet, children }: { name: string; className?: string; children: ReactNode }) {
  const t = useStrings();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function choose(target: Element) {
    if (!target.closest("button") || target.closest("[data-keep-open]")) return;
    setOpen(false);
    // Unless the action moved focus somewhere useful, such as a form it opened, keep it here.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) toggle.current?.focus();
    });
  }

  return (
    <div
      ref={root}
      className={styles.menu}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        toggle.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button ref={toggle} type="button" className={className} aria-expanded={open} aria-label={name} onClick={() => setOpen(!open)}>
        {t.more}
      </button>
      {open && <div ref={printDown} className={styles.panel} role="group" aria-label={name} onClick={(event) => choose(event.target as Element)}>{children}</div>}
    </div>
  );
}

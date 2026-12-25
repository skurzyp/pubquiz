"use client";

import type { CSSProperties } from "react";
import { matFor } from "@/lib/mats";
import type { CategoryKind } from "@/lib/types";
import { useStrings } from "./Language";
import styles from "./Mat.module.css";

/** A round beer mat: the category's number in its colour, with the kind for music and film. */
export function Mat({ index, kind, size = "medium" }: { index: number; kind: CategoryKind; size?: "tiny" | "small" | "medium" | "large" }) {
  const t = useStrings();
  const mat = matFor(index);
  const label = t.kinds[kind];
  return (
    <span
      className={`${styles.mat} ${styles[size]}`}
      style={{ "--ground": mat.ground, "--on-ground": mat.text } as CSSProperties}
      role="img"
      aria-label={t.mat(index + 1, label)}
    >
      <span className={styles.number}>{index + 1}</span>
      {label && <span className={styles.kind}>{label}</span>}
    </span>
  );
}

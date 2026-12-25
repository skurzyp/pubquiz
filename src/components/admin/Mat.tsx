"use client";

import type { CSSProperties } from "react";
import { matFor } from "@/lib/mats";
import type { CategoryKind } from "@/lib/types";
import { useStrings } from "./Language";
import { Icon } from "@/components/play/Icon";
import styles from "./Mat.module.css";

/**
 * A round beer mat, dithered at the edge away from the light: the category's number in its colour, with the kind for music and film: a word on a large
 * mat, a picture on the smaller ones, whose ring no word fits in every language.
 */
export function Mat({ index, kind, size = "medium" }: { index: number; kind: CategoryKind; size?: "tiny" | "small" | "medium" | "large" }) {
  const t = useStrings();
  const mat = matFor(index);
  const label = t.kinds[kind];
  return (
    <span
      className={`${styles.mat} ${styles[size]}`}
      style={{ "--ground": mat.ground, "--shade": mat.shade, "--on-ground": mat.text } as CSSProperties}
      role="img"
      aria-label={t.mat(index + 1, label)}
    >
      <span className={styles.number}>{index + 1}</span>
      {kind !== "text" && <span className={styles.kind}>{size === "large" ? label : <Icon name={kind} />}</span>}
    </span>
  );
}

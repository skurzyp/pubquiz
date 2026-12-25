import type { CSSProperties } from "react";
import { matFor } from "@/lib/mats";
import type { CategoryKind } from "@/lib/types";
import styles from "./Mat.module.css";

const KIND = { text: null, music: "music", film: "film" } as const;

/** A round beer mat: the category's number in its colour, with the kind for music and film. */
export function Mat({ index, kind, size = "medium" }: { index: number; kind: CategoryKind; size?: "small" | "medium" }) {
  const mat = matFor(index);
  const label = KIND[kind];
  return (
    <span
      className={`${styles.mat} ${styles[size]}`}
      style={{ "--ground": mat.ground, "--on-ground": mat.text } as CSSProperties}
      role="img"
      aria-label={`Category ${index + 1}${label ? `, ${label}` : ""}`}
    >
      <span className={styles.number}>{index + 1}</span>
      {label && <span className={styles.kind}>{label}</span>}
    </span>
  );
}

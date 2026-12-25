"use client";

import Link from "next/link";
import { LanguageSwitch, useStrings } from "./Language";
import styles from "./language.module.css";
import ui from "./ui.module.css";

export function TopBar({ back = true }: { back?: boolean }) {
  const t = useStrings();
  return (
    <div className={styles.top}>
      {back && <Link className={ui.back} href="/">{t.allQuizzes}</Link>}
      <LanguageSwitch />
    </div>
  );
}

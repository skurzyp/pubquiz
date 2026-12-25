"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition, type ReactNode } from "react";
import { UI_LANGUAGE_COOKIE, UI_LANGUAGES, type UiLanguage } from "@/lib/ui-language";
import { uiStrings } from "./strings";
import styles from "./language.module.css";

const LanguageContext = createContext<UiLanguage>("en");

export function LanguageProvider({ language, children }: { language: UiLanguage; children: ReactNode }) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export const useStrings = () => uiStrings(useContext(LanguageContext));

const NAMES: Record<UiLanguage, { short: string; full: string }> = {
  pl: { short: "PL", full: "Polski" },
  en: { short: "ENG", full: "English" },
};

export function LanguageSwitch() {
  const router = useRouter();
  const current = useContext(LanguageContext);
  const t = useStrings();
  const [pending, startTransition] = useTransition();

  function choose(language: UiLanguage) {
    document.cookie = `${UI_LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
    // Re-renders the server parts in the new language and keeps whatever has been typed.
    startTransition(() => router.refresh());
  }

  return (
    <div className={styles.switch} role="group" aria-label={t.appLanguage} aria-busy={pending}>
      {UI_LANGUAGES.map((language) => (
        <button key={language} type="button" lang={language} aria-label={`${NAMES[language].short}, ${NAMES[language].full}`} aria-pressed={language === current} onClick={() => choose(language)}>
          {NAMES[language].short}
        </button>
      ))}
    </div>
  );
}

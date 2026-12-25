/** Language of the app around the quiz. The quiz itself has its own, in its setup. */
export const UI_LANGUAGES = ["pl", "en"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

export const UI_LANGUAGE_COOKIE = "pubquiz-language";

export const parseUiLanguage = (value: string | undefined): UiLanguage => (value === "pl" ? "pl" : "en");

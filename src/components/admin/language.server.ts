import "server-only";
import { cookies } from "next/headers";
import { parseUiLanguage, UI_LANGUAGE_COOKIE } from "@/lib/ui-language";
import { uiStrings } from "./strings";

export const uiLanguage = async () => parseUiLanguage((await cookies()).get(UI_LANGUAGE_COOKIE)?.value);

/** Strings for server components. Client components use useStrings(). */
export const getStrings = async () => uiStrings(await uiLanguage());

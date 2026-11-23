import type { Locale } from "./config";
import { vi } from "./vi";

/** Values for the {name} placeholders in a message. */
export type MessageValues = Record<string, string | number | null | undefined>;

const DICTIONARIES: Record<Locale, Readonly<Record<string, string>>> = { en: {}, vi };

/**
 * The text in the given language. Messages are filed under their English
 * wording, so English needs no dictionary and a message nobody has translated
 * yet still reads in English. Translating text that is already translated
 * returns it unchanged, so shared components can pass their props through
 * this without knowing whether the caller already did.
 */
export function translate(locale: Locale, text: string, values?: MessageValues): string {
    const template = DICTIONARIES[locale][text] ?? text;
    if (!values) return template;
    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
        name in values ? String(values[name] ?? "") : placeholder,
    );
}

/** Whether a message has a translation for the language; English always does. */
export const hasTranslation = (locale: Locale, text: string) => locale === "en" || text in DICTIONARIES[locale];

/**
 * Marks English text kept outside a component (a constant, a service's error)
 * as a message, so the dictionary check finds it. It returns the text as is;
 * the place that shows it translates it with t().
 */
export const msg = (text: string) => text;

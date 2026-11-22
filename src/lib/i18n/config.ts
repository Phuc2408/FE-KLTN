/** The interface languages. English is the source: its text is the key every translation is filed under. */
export const LOCALES = ["en", "vi"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Remembers the choice for a year; read on the server so the first paint is already in that language. */
export const LOCALE_COOKIE = "locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Each language named in itself, as a language menu shows it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", vi: "Tiếng Việt" };
export const LOCALE_SHORT: Record<Locale, string> = { en: "EN", vi: "VI" };

/** For dates written out by the browser. */
export const DATE_LOCALES: Record<Locale, string> = { en: "en-GB", vi: "vi-VN" };

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

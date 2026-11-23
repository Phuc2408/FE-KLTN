"use client";

import { createContext, Fragment, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "./config";
import { translate, type MessageValues } from "./translate";

interface I18nContextValue {
    locale: Locale;
    setLocale: (locale: Locale) => void;
}

// Without a provider (tests, a stray island) everything reads in English.
const I18nContext = createContext<I18nContextValue>({ locale: DEFAULT_LOCALE, setLocale: () => {} });

/**
 * Holds the interface language. The server reads it from the cookie for the
 * first paint, so a reload never flashes the other language; switching here
 * re-renders every client component that reads it and refreshes the server
 * ones, such as the landing page.
 */
export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children?: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>(initialLocale);
    const router = useRouter();

    const setLocale = useCallback((next: Locale) => {
        setLocaleState(next);
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
        document.documentElement.lang = next;
        router.refresh();
    }, [router]);

    const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Pieces wrapped in tags inside a message, such as "Running in <b>mock mode</b>",
 * so a translation can move them around a sentence.
 */
export type RichParts = Record<string, (chunk: ReactNode) => ReactNode>;

export function useT() {
    const { locale, setLocale } = useContext(I18nContext);

    const t = useCallback((text: string, values?: MessageValues) => translate(locale, text, values), [locale]);

    /** A message with tagged pieces rendered by `parts`, e.g. rich("Hello <b>{name}</b>", { b: (c) => <b>{c}</b> }, { name }). */
    const rich = useCallback((text: string, parts: RichParts, values?: MessageValues): ReactNode => {
        const translated = translate(locale, text, values);
        const pieces: ReactNode[] = [];
        const pattern = /<(\w+)>(.*?)<\/\1>/g;
        let last = 0;
        for (let match = pattern.exec(translated); match; match = pattern.exec(translated)) {
            if (match.index > last) pieces.push(translated.slice(last, match.index));
            const render = parts[match[1]];
            pieces.push(<Fragment key={match.index}>{render ? render(match[2]) : match[2]}</Fragment>);
            last = match.index + match[0].length;
        }
        if (last < translated.length) pieces.push(translated.slice(last));
        return pieces;
    }, [locale]);

    return { t, rich, locale, setLocale };
}

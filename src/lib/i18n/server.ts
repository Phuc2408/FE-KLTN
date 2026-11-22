import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./config";
import { translate, type MessageValues } from "./translate";

/** The visitor's interface language, for server components; English until they pick one. */
export async function getLocale(): Promise<Locale> {
    const stored = (await cookies()).get(LOCALE_COOKIE)?.value;
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
}

/** The server components' t(): the same messages as useT(), in the visitor's language. */
export async function getServerT() {
    const locale = await getLocale();
    return { locale, t: (text: string, values?: MessageValues) => translate(locale, text, values) };
}

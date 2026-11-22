import { DATE_LOCALES, type Locale } from "@/lib/i18n/config";
import { translate, type MessageValues } from "@/lib/i18n/translate";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Relative-time label in the interface language (English by default). Returns
 * an em dash when the timestamp is missing or unparseable so tables never
 * render "Invalid Date".
 */
export const formatRelativeTime = (value?: string | number | Date | null, locale: Locale = "en") => {
    const t = (text: string, values?: MessageValues) => translate(locale, text, values);
    if (!value) {
        return "—";
    }

    const timestamp = new Date(value).getTime();
    if (Number.isNaN(timestamp)) {
        return "—";
    }

    const elapsed = Date.now() - timestamp;

    if (elapsed < MINUTE) {
        return t("Just now");
    }

    if (elapsed < HOUR) {
        const minutes = Math.floor(elapsed / MINUTE);
        return minutes === 1 ? t("1 minute ago") : t("{count} minutes ago", { count: minutes });
    }

    if (elapsed < DAY) {
        const hours = Math.floor(elapsed / HOUR);
        return hours === 1 ? t("1 hour ago") : t("{count} hours ago", { count: hours });
    }

    if (elapsed < 30 * DAY) {
        const days = Math.floor(elapsed / DAY);
        return days === 1 ? t("1 day ago") : t("{count} days ago", { count: days });
    }

    return new Date(timestamp).toLocaleDateString(DATE_LOCALES[locale], {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

/** Lowercase and without Vietnamese accents, so that "hoi nghi" finds "Hội nghị". */
export const normalizeForSearch = (value: string) =>
    value
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .trim();

/**
 * A download name made from a project's title: the title as shown, accents and
 * spaces kept, without the characters Windows refuses in a file name.
 */
const downloadName = (title: string | null | undefined, fallback: string, extension: string) => {
    const name = (title ?? "")
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        // Windows drops a trailing dot or space, which would change the extension.
        .replace(/[. ]+$/, "");

    return `${name || fallback}.${extension}`;
};

/** A download name for a project's PDF. */
export const pdfFileName = (title?: string | null) => downloadName(title, "document", "pdf");

/** A download name for a project's sources as a ZIP. */
export const zipFileName = (title?: string | null) => downloadName(title, "project", "zip");

/** Up to two uppercase initials for avatar chips. */
export const getInitials = (...parts: Array<string | undefined | null>) => {
    const initials = parts
        .map((part) => part?.trim()?.charAt(0) ?? "")
        .filter(Boolean)
        .join("")
        .slice(0, 2)
        .toUpperCase();

    return initials || "U";
};

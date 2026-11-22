import { msg } from "@/lib/i18n";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * English relative-time label. Returns an em dash when the timestamp is
 * missing or unparseable so tables never render "Invalid Date".
 */
export const formatRelativeTime = (value?: string | number | Date | null) => {
    if (!value) {
        return "—";
    }

    const timestamp = new Date(value).getTime();
    if (Number.isNaN(timestamp)) {
        return "—";
    }

    const elapsed = Date.now() - timestamp;

    if (elapsed < MINUTE) {
        return msg("Just now");
    }

    if (elapsed < HOUR) {
        const minutes = Math.floor(elapsed / MINUTE);
        return minutes === 1 ? msg("1 minute ago") : `${minutes} minutes ago`;
    }

    if (elapsed < DAY) {
        const hours = Math.floor(elapsed / HOUR);
        return hours === 1 ? msg("1 hour ago") : `${hours} hours ago`;
    }

    if (elapsed < 30 * DAY) {
        const days = Math.floor(elapsed / DAY);
        return days === 1 ? msg("1 day ago") : `${days} days ago`;
    }

    return new Date(timestamp).toLocaleDateString("en-GB", {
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
 * A download name for a project's PDF: the title as shown, accents and spaces
 * kept, without the characters Windows refuses in a file name.
 */
export const pdfFileName = (title?: string | null) => {
    const name = (title ?? "")
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        // Windows drops a trailing dot or space, which would change the extension.
        .replace(/[. ]+$/, "");

    return `${name || "document"}.pdf`;
};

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

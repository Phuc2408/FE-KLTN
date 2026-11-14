const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Vietnamese relative-time label. Returns an em dash when the timestamp is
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
        return "Vừa xong";
    }

    if (elapsed < HOUR) {
        const minutes = Math.floor(elapsed / MINUTE);
        return `${minutes} phút trước`;
    }

    if (elapsed < DAY) {
        const hours = Math.floor(elapsed / HOUR);
        return `${hours} giờ trước`;
    }

    if (elapsed < 30 * DAY) {
        const days = Math.floor(elapsed / DAY);
        return `${days} ngày trước`;
    }

    return new Date(timestamp).toLocaleDateString("vi-VN", {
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

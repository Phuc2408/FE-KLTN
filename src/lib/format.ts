const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * "3 minutes ago" style label. Returns an em dash when the timestamp is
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
        return "just now";
    }

    if (elapsed < HOUR) {
        const minutes = Math.floor(elapsed / MINUTE);
        return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    }

    if (elapsed < DAY) {
        const hours = Math.floor(elapsed / HOUR);
        return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }

    if (elapsed < 30 * DAY) {
        const days = Math.floor(elapsed / DAY);
        return `${days} day${days === 1 ? "" : "s"} ago`;
    }

    return new Date(timestamp).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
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

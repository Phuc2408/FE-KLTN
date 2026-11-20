"use client";

import { useCallback, useState } from "react";

const read = (key: string, fallback: boolean) => {
    if (typeof window === "undefined") return fallback;
    try {
        const stored = window.localStorage.getItem(key);
        return stored === null ? fallback : stored === "true";
    } catch {
        return fallback;
    }
};

/**
 * A boolean UI preference, such as a collapsed panel, kept in this browser.
 * Storage can be blocked or full; the toggle then still works for the visit.
 */
export function usePersistentFlag(key: string, fallback: boolean) {
    const [value, setValue] = useState(() => read(key, fallback));

    const update = useCallback((next: boolean | ((current: boolean) => boolean)) => {
        setValue((current) => {
            const resolved = typeof next === "function" ? next(current) : next;
            try {
                window.localStorage.setItem(key, String(resolved));
            } catch {
                // Keep the in-memory value only.
            }
            return resolved;
        });
    }, [key]);

    return [value, update] as const;
}

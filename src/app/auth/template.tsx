"use client";

import { useEffect } from "react";

/**
 * Remounts for each auth page, because the auth layout itself stays mounted.
 * The form fades in when it swaps, and the page glides up from where the reader
 * was. Links into these pages set `scroll={false}` so Next does not jump to the
 * top first; `scrollTo` follows the smooth `scroll-behavior` in globals.css,
 * which also honours the reduced-motion setting.
 */
export default function AuthTemplate({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        window.scrollTo({ top: 0 });
    }, []);

    return <div className="animate-fade-in">{children}</div>;
}

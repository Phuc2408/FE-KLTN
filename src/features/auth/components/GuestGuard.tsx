"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { hasSession, safeInternalPath } from "@/lib/auth/session";
import { useNextPath } from "../hooks/useNextPath";

/**
 * Only sign-ins from other tabs (`storage`). A sign-in on this page is
 * redirected by the form itself; also reacting to its `auth-session-change`
 * raced that redirect and reloaded the destination page a moment later.
 */
const subscribeToSession = (onChange: () => void) => {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
};

export function GuestGuard({ children }: { children: ReactNode }) {
    const router = useRouter();
    // `null` while hydrating: the server cannot see the session. Treating that
    // as "signed in" fired the redirect below during hydration, before `next`
    // was readable, which bounced every `?next=` link to the dashboard.
    const sessionExists = useSyncExternalStore<boolean | null>(subscribeToSession, hasSession, () => null);
    const next = useNextPath();

    // Already signed in: go where the visitor was heading (e.g. an invite link).
    useEffect(() => {
        if (sessionExists === true) {
            router.replace(safeInternalPath(next));
        }
    }, [next, router, sessionExists]);

    return sessionExists === false ? children : <div className="h-80" aria-hidden />;
}

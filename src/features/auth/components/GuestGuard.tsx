"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { hasSession } from "@/lib/auth/session";

const subscribeToSession = (onChange: () => void) => {
    window.addEventListener("auth-session-change", onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener("auth-session-change", onChange);
        window.removeEventListener("storage", onChange);
    };
};

export function GuestGuard({ children }: { children: ReactNode }) {
    const router = useRouter();
    const sessionExists = useSyncExternalStore(subscribeToSession, hasSession, () => true);

    useEffect(() => {
        if (sessionExists) {
            router.replace("/dashboard");
        }
    }, [router, sessionExists]);

    return sessionExists ? <div className="h-80" aria-hidden /> : children;
}

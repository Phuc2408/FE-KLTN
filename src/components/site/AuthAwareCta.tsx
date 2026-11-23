"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { hasSession } from "@/lib/auth/session";
import { useT } from "@/lib/i18n";

export function AuthAwareCta({ variant = "hero" }: { variant?: "hero" | "closing" }) {
    const { t } = useT();
    const [signedIn, setSignedIn] = useState<boolean | null>(null);

    useEffect(() => {
        const sync = () => setSignedIn(hasSession());
        sync();
        window.addEventListener("storage", sync);
        window.addEventListener("auth-session-change", sync);
        window.addEventListener("focus", sync);
        return () => {
            window.removeEventListener("storage", sync);
            window.removeEventListener("auth-session-change", sync);
            window.removeEventListener("focus", sync);
        };
    }, []);

    if (signedIn === null) return <span className={variant === "hero" ? "block h-12" : "block h-11 w-48"} aria-hidden />;

    if (signedIn) {
        return (
            <Link href="/dashboard" className={variant === "closing"
                ? "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-brand transition-opacity hover:opacity-90"
                : "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90"}>
                <LayoutDashboard className="size-4" aria-hidden />{" "}{t("Open dashboard")}</Link>
        );
    }

    if (variant === "closing") {
        return (
            <Link href="/auth/register" scroll={false} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-brand transition-opacity hover:opacity-90">{t("Create an account")}{" "}<ArrowRight className="size-4" aria-hidden />
            </Link>
        );
    }

    return (
        <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/auth/register" scroll={false} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90">{t("Start writing")}{" "}<ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/auth/login" scroll={false} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand">{t("Sign in to your projects")}</Link>
        </div>
    );
}

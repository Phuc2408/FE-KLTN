"use client";

import { Globe } from "lucide-react";
import { cn } from "@/lib/cn";
import { LOCALE_NAMES, LOCALE_SHORT, LOCALES, useT } from "@/lib/i18n";

/**
 * The interface language as a two-way switch. "short" (EN | VI) fits headers
 * and the account menu; "full" (English | Tiếng Việt) suits the profile. Each
 * language is written in itself, so it can be found whatever is showing now.
 */
export function LanguageSwitcher({
    variant = "short",
    showIcon = false,
    className,
}: {
    variant?: "short" | "full";
    /** A globe before the switch, where nothing else says what it is for. */
    showIcon?: boolean;
    className?: string;
}) {
    const { t, locale, setLocale } = useT();

    return (
        <div className={cn("inline-flex items-center gap-1.5", className)}>
            {showIcon && <Globe className="size-4 text-ink-subtle" aria-hidden />}
            <div
                role="radiogroup"
                aria-label={t("Language")}
                className="inline-flex items-center rounded-lg border border-line bg-surface-muted p-0.5"
            >
                {LOCALES.map((code) => {
                    const selected = locale === code;
                    return (
                        <button
                            key={code}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            lang={code}
                            title={LOCALE_NAMES[code]}
                            onClick={() => {
                                if (!selected) setLocale(code);
                            }}
                            className={cn(
                                "cursor-pointer rounded-md font-semibold transition-colors",
                                variant === "full" ? "px-3 py-1.5 text-[13px]" : "px-2 py-1 text-[11px] tracking-wide",
                                selected ? "bg-surface text-brand shadow-soft" : "text-ink-muted hover:text-ink",
                            )}
                        >
                            {variant === "full" ? LOCALE_NAMES[code] : LOCALE_SHORT[code]}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

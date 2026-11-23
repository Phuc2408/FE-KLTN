"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    icon?: React.ElementType;
    error?: string;
    /** Rendered inside the field on the right, e.g. a show-password toggle. */
    trailing?: React.ReactNode;
    wrapperClassName?: string;
}

export const Input = ({
    label,
    icon: Icon,
    error,
    trailing,
    wrapperClassName,
    className,
    id,
    ...props
}: InputProps) => {
    const { t } = useT();
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;

    return (
        <div className={cn("flex w-full flex-col gap-1.5", wrapperClassName)}>
            {label && (
                <label htmlFor={inputId} className="text-sm font-semibold text-ink-muted">
                    {label}
                    {/* Rule 59: required fields are marked, not left to guesswork. */}
                    {props.required && (
                        <span className="ml-0.5 text-danger-ink" aria-hidden>
                            *
                        </span>
                    )}
                    {props.required && <span className="sr-only">{" "}{t("(required)")}</span>}
                </label>
            )}

            <div className="relative">
                {Icon && (
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle">
                        <Icon className="size-[18px]" aria-hidden />
                    </span>
                )}

                <input
                    {...props}
                    id={inputId}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    /* Field shape from ftisu.vn's contact form: 8px radius on a
                       hairline outline, and a two-pixel primary-fixed-dim ring
                       on focus rather than a wide glow. */
                    className={cn(
                        "h-11 w-full rounded-lg border bg-surface text-sm text-ink transition-all duration-200",
                        "placeholder:text-ink-subtle",
                        "focus:outline-none focus:ring-2",
                        Icon ? "pl-10" : "pl-4",
                        trailing ? "pr-11" : "pr-4",
                        error
                            ? "border-danger-line focus:border-danger focus:ring-danger-soft"
                            : "border-line-strong hover:border-ink-subtle focus:border-brand focus:ring-brand-line",
                        className
                    )}
                />

                {trailing && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</span>
                )}
            </div>

            {error && (
                <p id={errorId} className="text-xs font-medium text-danger-ink">
                    {t(error)}
                </p>
            )}
        </div>
    );
};

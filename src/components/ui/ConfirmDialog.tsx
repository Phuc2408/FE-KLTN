"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { msg, useT } from "@/lib/i18n";

export interface ConfirmOptions {
    title: string;
    /** The thing being deleted, shown in bold above the description. */
    subject?: string;
    description: string;
    confirmLabel?: string;
    /**
     * "danger" (the default) for deleting something or cutting someone off: a red button.
     * "default" for any other step worth a second thought, such as emailing a reset link.
     */
    tone?: "danger" | "default";
    /** Replaces the bin shown for a deletion. */
    icon?: LucideIcon;
}

function ConfirmDialog({
    title,
    subject,
    description,
    confirmLabel = msg("Delete"),
    tone = "danger",
    icon: Icon = Trash2,
    onConfirm,
    onCancel,
}: ConfirmOptions & { onConfirm: () => void; onCancel: () => void }) {
    const { t } = useT();
    const titleId = useId();
    const descriptionId = useId();
    const cancelRef = useRef<HTMLButtonElement>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        const { overflow, paddingRight } = document.body.style;

        // Hiding the scrollbar would otherwise nudge the page sideways behind the dialog.
        // Measured from the layout, because scrollbars are fractional at a scaled display.
        const pageWidth = () => document.documentElement.getBoundingClientRect().width;
        const widthBefore = pageWidth();
        document.body.style.overflow = "hidden";
        const widthGained = pageWidth() - widthBefore;
        if (widthGained > 0) {
            document.body.style.paddingRight = `${widthGained}px`;
        }

        // Starts on the safe choice, so a stray Enter cannot delete anything.
        cancelRef.current?.focus();

        return () => {
            document.body.style.overflow = overflow;
            document.body.style.paddingRight = paddingRight;
            previousFocus?.focus();
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                // Captured first, so a dialog underneath does not close along with this one.
                event.stopPropagation();
                onCancel();
            } else if (event.key === "Tab") {
                event.preventDefault();
                const next = document.activeElement === cancelRef.current ? confirmRef : cancelRef;
                next.current?.focus();
            }
        };

        window.addEventListener("keydown", onKeyDown, true);
        return () => window.removeEventListener("keydown", onKeyDown, true);
    }, [onCancel]);

    // In a portal so it always sits above whatever opened it, including another dialog.
    return createPortal(
        <div
            className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onCancel();
            }}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                className="w-full max-w-md animate-fade-in rounded-xl border border-line-strong bg-surface-raised p-6 shadow-pop"
            >
                <div className="flex gap-4">
                    <span className={tone === "danger"
                        ? "grid size-10 shrink-0 place-items-center rounded-full bg-danger-soft text-danger-ink"
                        : "grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"}>
                        <Icon className="size-5" aria-hidden />
                    </span>

                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="font-display text-lg font-bold text-ink">
                            {t(title)}
                        </h2>
                        <div id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                            {subject && (
                                <p title={subject} className="mb-1 line-clamp-3 font-semibold text-ink [overflow-wrap:anywhere]">
                                    {subject}
                                </p>
                            )}
                            <p>{t(description)}</p>
                        </div>
                    </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <Button ref={cancelRef} type="button" variant="secondary" onClick={onCancel}>{t("Cancel")}</Button>
                    <Button ref={confirmRef} type="button" variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm}>
                        {t(confirmLabel)}
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    );
}

/**
 * The styled replacement for `window.confirm`: await `confirm`
 * for the answer, and render `confirmDialog` anywhere in the component.
 */
export const useConfirmDialog = () => {
    const [request, setRequest] = useState<(ConfirmOptions & { resolve: (answer: boolean) => void }) | null>(null);

    const confirm = useCallback(
        (options: ConfirmOptions) =>
            new Promise<boolean>((resolve) => {
                setRequest({ ...options, resolve });
            }),
        []
    );

    const answer = useCallback(
        (value: boolean) => {
            request?.resolve(value);
            setRequest(null);
        },
        [request]
    );

    const onCancel = useCallback(() => answer(false), [answer]);
    const onConfirm = useCallback(() => answer(true), [answer]);

    const confirmDialog = request ? (
        <ConfirmDialog
            title={request.title}
            subject={request.subject}
            description={request.description}
            confirmLabel={request.confirmLabel}
            tone={request.tone}
            icon={request.icon}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    ) : null;

    return { confirm, confirmDialog };
};

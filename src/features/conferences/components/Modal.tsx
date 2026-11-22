'use client';

import { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { useT } from '@/lib/i18n';

interface ModalProps {
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    onClose: () => void;
    busy?: boolean;
    children: React.ReactNode;
}

/** Dialog frame matching ShareProjectDialog: Escape / backdrop click closes it. */
export function Modal({ title, subtitle, icon, onClose, busy = false, children }: ModalProps) {
    const { t } = useT();
    const titleId = useId();

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !busy) onClose();
        };
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', handleEscape);
        };
    }, [onClose, busy]);

    return (
        <div
            className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="flex max-h-[min(760px,calc(100dvh-2rem))] w-full max-w-lg animate-fade-in flex-col overflow-hidden rounded-xl border border-line-strong bg-surface-raised shadow-pop"
            >
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-2">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                            {icon}
                        </span>
                        <div className="min-w-0">
                            <h2 id={titleId} className="text-base font-bold text-ink">
                                {title}
                            </h2>
                            {subtitle && <p className="truncate text-[13px] text-ink-muted">{subtitle}</p>}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label={t("Close")}
                        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-canvas-accent hover:text-ink disabled:cursor-wait disabled:opacity-50"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>

                <div className="scrollbar-slim overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            </div>
        </div>
    );
}

export const fieldLabelClass = 'text-sm font-semibold text-ink-muted';

export const textareaClass =
    'w-full resize-none rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm text-ink transition-all placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line';

/** Splits a pasted list of emails on commas, semicolons, spaces or new lines. */
export const parseEmails = (value: string) =>
    value
        .split(/[\s,;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter((email) => email.includes('@'));

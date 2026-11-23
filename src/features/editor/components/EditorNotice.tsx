'use client';

import { useEffect } from 'react';
import { AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

export interface EditorNoticeData {
    /** A fresh id restarts the timer even when the text repeats. */
    id: number;
    tone: 'info' | 'error';
    text: string;
    action?: { label: string; run: () => void };
    /** Shows the Ctrl+Z hint beside the action. */
    undoable?: boolean;
    durationMs?: number;
}

interface EditorNoticeProps {
    notice: EditorNoticeData | null;
    onDismiss: () => void;
}

/** One short-lived message at a time; a newer one replaces the last. */
export default function EditorNotice({ notice, onDismiss }: EditorNoticeProps) {
    const { t } = useT();
    useEffect(() => {
        if (!notice) {
            return;
        }
        const timeout = setTimeout(onDismiss, notice.durationMs ?? (notice.tone === 'error' ? 8000 : 5000));
        return () => clearTimeout(timeout);
    }, [notice, onDismiss]);

    const Icon = notice?.tone === 'error' ? AlertCircle : Info;

    return (
        // Kept mounted so screen readers announce messages placed into it.
        <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-1/2 z-[var(--z-overlay)] w-max max-w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2">
            {notice && (
                <div
                    key={notice.id}
                    role={notice.tone === 'error' ? 'alert' : 'status'}
                    className={cn(
                        'pointer-events-auto flex animate-fade-in items-center gap-2.5 rounded-lg border py-2 pl-3 pr-1.5 text-[13px] shadow-pop',
                        notice.tone === 'error'
                            ? 'border-danger-line bg-danger-soft text-danger-ink'
                            : 'border-line-strong bg-surface-raised text-ink'
                    )}
                >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 leading-snug">{t(notice.text)}</span>

                    {notice.action && (
                        <button
                            type="button"
                            onClick={() => {
                                notice.action?.run();
                                onDismiss();
                            }}
                            className="shrink-0 cursor-pointer rounded px-2 py-1 font-semibold text-brand transition-colors hover:bg-brand-soft"
                        >
                            {t(notice.action.label)}
                            {notice.undoable && (
                                <kbd className="ml-1.5 font-sans text-[11px] font-normal text-ink-subtle">Ctrl+Z</kbd>
                            )}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onDismiss}
                        aria-label={t("Dismiss")}
                        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                        <X className="size-3.5" aria-hidden />
                    </button>
                </div>
            )}
        </div>
    );
}

'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useT } from '@/lib/i18n';

interface PdfPageNavigationProps {
    page: number;
    total: number;
    onNavigate: (page: number) => void;
}

/** Keep a typed destination intact if the visible page changes before Enter. */
export default function PdfPageNavigation({ page, total, onNavigate }: PdfPageNavigationProps) {
    const { t } = useT();
    const inputRef = useRef<HTMLInputElement>(null);
    const [draft, setDraft] = useState<string | null>(null);

    const reset = () => {
        inputRef.current?.setCustomValidity('');
        setDraft(null);
    };
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const value = (draft ?? String(page)).trim();
        const destination = Number(value);
        if (!/^\d+$/.test(value) || !Number.isInteger(destination) || destination < 1 || destination > total) {
            inputRef.current?.setCustomValidity(t("Enter a page number from 1 to {total}.", { total }));
            inputRef.current?.reportValidity();
            inputRef.current?.select();
            return;
        }
        reset();
        onNavigate(destination);
        inputRef.current?.blur();
    };

    return (
        <form onSubmit={submit} aria-label={t("PDF page navigation")}
            className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-ink-muted">
            <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                aria-label={t("PDF page number")}
                title={t("Enter a page from 1 to {total}, then press Enter", { total })}
                value={draft ?? String(page)}
                style={{ width: `${Math.max(2, String(total).length)}ch` }}
                className="min-w-0 rounded-sm border border-transparent bg-transparent py-0.5 text-center text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand invalid:text-danger-ink"
                onFocus={(event) => {
                    setDraft(event.currentTarget.value);
                    event.currentTarget.select();
                }}
                onChange={(event) => {
                    event.currentTarget.setCustomValidity('');
                    setDraft(event.currentTarget.value);
                }}
                onBlur={reset}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        reset();
                        event.currentTarget.blur();
                    }
                }}
            />
            <span aria-hidden>/</span>
            <span aria-hidden>{total}</span>
            <span role="status" aria-label={t("PDF page {page} of {total}", { page, total })} className="sr-only">
                {page}/{total}
            </span>
        </form>
    );
}

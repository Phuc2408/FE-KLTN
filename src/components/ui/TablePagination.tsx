"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { getPageItems } from "./Pagination";
import { Select } from "./Select";
import { useT } from "@/lib/i18n";

export const PAGE_SIZES = [10, 20, 50];

interface TablePaginationProps {
    page: number;
    pageCount: number;
    onPageChange: (page: number) => void;
    pageSize: number;
    onPageSizeChange: (size: number) => void;
    pageSizes?: number[];
    /** What is on screen, such as "Showing 1–10 of 23 accounts"; read out when it changes. */
    summary?: ReactNode;
}

const PAGE_BUTTON = "grid h-7 min-w-7 shrink-0 place-items-center rounded-md px-1.5 text-xs tabular-nums transition-colors";

/**
 * The foot of a table, inside its card under a rule: what is showing on the
 * left; rows per page, a page box to type into, and Previous / pages / Next on
 * the right. It stays while the table is empty, at page 1 of 1.
 */
export function TablePagination({
    page,
    pageCount,
    onPageChange,
    pageSize,
    onPageSizeChange,
    pageSizes = PAGE_SIZES,
    summary,
}: TablePaginationProps) {
    const { t } = useT();
    const goTo = (target: number) => {
        const next = Math.min(Math.max(1, target), pageCount);
        if (next !== page) onPageChange(next);
    };

    // Typed pages apply on Enter or on leaving the box; anything that is not a page puts the current one back.
    const commitTyped = (input: HTMLInputElement) => {
        const typed = Number.parseInt(input.value, 10);
        if (Number.isFinite(typed)) goTo(typed);
        input.value = String(Number.isFinite(typed) ? Math.min(Math.max(1, typed), pageCount) : page);
    };

    return (
        <div className="flex flex-col gap-3 border-t border-line px-5 py-3 text-xs text-ink-muted lg:flex-row lg:items-center lg:justify-between">
            <p className="text-ink-subtle" aria-live="polite">{summary}</p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="flex items-center gap-2">
                    <span aria-hidden>{t("Rows per page")}</span>
                    <Select
                        value={String(pageSize)}
                        onChange={(size) => onPageSizeChange(Number(size))}
                        options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))}
                        label={t("Rows per page")}
                        size="xs"
                        className="w-16"
                    />
                </div>

                <label className="flex items-center gap-2">{t("Page")}<input
                        // Remounted with each page, so the box always starts from the page on screen.
                        key={page}
                        type="text"
                        inputMode="numeric"
                        defaultValue={page}
                        aria-label={t("Page number, of {pageCount}", { pageCount })}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                commitTyped(event.currentTarget);
                            }
                        }}
                        onBlur={(event) => commitTyped(event.currentTarget)}
                        className="h-7 w-11 rounded border border-line-strong bg-surface text-center text-xs tabular-nums text-ink outline-none transition-colors hover:border-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand-line"
                    />
                    <span aria-hidden>/ {pageCount}</span>
                </label>

                <nav aria-label={t("Pagination")} className="flex items-center gap-1">
                    <EdgeButton label={t("Previous")} atEdge={page <= 1} onClick={() => goTo(page - 1)} />
                    {getPageItems(page, pageCount).map((item) =>
                        typeof item === "number" ? (
                            <button
                                key={item}
                                type="button"
                                onClick={() => goTo(item)}
                                aria-label={t("Page {item}", { item })}
                                aria-current={item === page ? "page" : undefined}
                                className={cn(
                                    PAGE_BUTTON,
                                    item === page
                                        ? "bg-brand font-semibold text-brand-ink"
                                        : "cursor-pointer font-medium text-ink-muted hover:bg-canvas-accent hover:text-brand",
                                )}
                            >
                                {item}
                            </button>
                        ) : (
                            <span key={item} aria-hidden className="grid h-7 w-5 place-items-center text-ink-subtle">…</span>
                        ),
                    )}
                    <EdgeButton label={t("Next")} atEdge={page >= pageCount} onClick={() => goTo(page + 1)} />
                </nav>
            </div>
        </div>
    );
}

function EdgeButton({ label, atEdge, onClick }: { label: string; atEdge: boolean; onClick: () => void }) {
    const { t } = useT();
    // aria-disabled rather than disabled: reaching the last page must not throw
    // keyboard focus off the button that was just pressed.
    return (
        <button
            type="button"
            onClick={atEdge ? undefined : onClick}
            aria-label={t("{label} page", { label })}
            aria-disabled={atEdge}
            className={cn(
                "h-7 rounded-md px-2 text-xs font-medium transition-colors",
                atEdge ? "cursor-not-allowed text-ink-subtle opacity-60" : "cursor-pointer text-ink-muted hover:bg-canvas-accent hover:text-brand",
            )}
        >
            {label}
        </button>
    );
}

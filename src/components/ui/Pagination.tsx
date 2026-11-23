import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";

type PageItem = number | "gap-start" | "gap-end";

/** Long lists always fill these slots, so the buttons stay put while clicking through. */
const MAX_SLOTS = 7;

export const getPageItems = (page: number, pageCount: number): PageItem[] => {
    if (pageCount <= MAX_SLOTS) {
        return Array.from({ length: pageCount }, (_, index) => index + 1);
    }

    if (page <= 4) {
        return [1, 2, 3, 4, 5, "gap-end", pageCount];
    }

    if (page >= pageCount - 3) {
        return [1, "gap-start", pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
    }

    return [1, "gap-start", page - 1, page, page + 1, "gap-end", pageCount];
};

/** Cuts one page out of a list. Clamping means emptying the last page falls back to the one before it. */
export const paginate = <T,>(items: T[], page: number, perPage: number) => {
    const pageCount = Math.max(1, Math.ceil(items.length / perPage));
    const currentPage = Math.min(page, pageCount);
    const start = (currentPage - 1) * perPage;

    return { currentPage, pageCount, pageItems: items.slice(start, start + perPage) };
};

const CIRCLE =
    "grid size-8 shrink-0 place-items-center rounded-full border text-[13px] tabular-nums sm:size-9";
const IDLE =
    "cursor-pointer border-chrome-line bg-surface font-medium text-ink-muted hover:border-brand-line hover:bg-row-hover hover:text-brand";

interface PaginationProps {
    page: number;
    pageCount: number;
    onPageChange: (page: number) => void;
}

export const Pagination = ({ page, pageCount, onPageChange }: PaginationProps) => {
    const { t } = useT();
    return (
    <nav aria-label={t("Pagination")} className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        {pageCount > 1 && (
            <ArrowButton
                icon={ChevronLeft}
                label={t("Previous page")}
                atEdge={page <= 1}
                onClick={() => onPageChange(page - 1)}
            />
        )}

        {getPageItems(page, pageCount).map((item) =>
            typeof item === "number" ? (
                <button
                    key={item}
                    type="button"
                    onClick={() => onPageChange(item)}
                    aria-label={t("Page {item}", { item })}
                    aria-current={item === page ? "page" : undefined}
                    className={cn(CIRCLE, item === page ? "border-brand bg-brand font-semibold text-brand-ink" : IDLE)}
                >
                    {item}
                </button>
            ) : (
                <span key={item} aria-hidden className="grid size-8 shrink-0 place-items-center text-ink-subtle sm:size-9">
                    …
                </span>
            )
        )}

        {pageCount > 1 && (
            <ArrowButton
                icon={ChevronRight}
                label={t("Next page")}
                atEdge={page >= pageCount}
                onClick={() => onPageChange(page + 1)}
            />
        )}
    </nav>
);
};

function ArrowButton({
    icon: Icon,
    label,
    atEdge,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    atEdge: boolean;
    onClick: () => void;
}) {
    // aria-disabled rather than disabled: reaching the last page must not throw
    // keyboard focus off the button that was just pressed.
    return (
        <button
            type="button"
            onClick={atEdge ? undefined : onClick}
            aria-label={label}
            aria-disabled={atEdge}
            className={cn(
                CIRCLE,
                atEdge ? "cursor-not-allowed border-chrome-line bg-surface text-ink-subtle opacity-50" : IDLE
            )}
        >
            <Icon className="size-4" aria-hidden />
        </button>
    );
}

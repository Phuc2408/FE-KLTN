import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

export const SearchInput = ({
    value,
    onChange,
    placeholder,
    label,
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** Announced by screen readers, since the field has no visible label. */
    label: string;
    className?: string;
}) => (
    <div className={cn("relative w-full", className)}>
        <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-subtle"
            aria-hidden
        />
        <input
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-11 pr-4 text-sm text-ink transition-all placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
        />
    </div>
);

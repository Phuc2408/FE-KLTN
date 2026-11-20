"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectOption<T extends string> {
    value: T;
    label: string;
}

interface SelectProps<T extends string> {
    value: T;
    onChange: (value: T) => void;
    options: SelectOption<T>[];
    /** Announced by screen readers, since the control shows only the chosen option. */
    label: string;
    className?: string;
    disabled?: boolean;
    /** A shorter control for dense toolbars. */
    compact?: boolean;
}

/**
 * A styled single-choice dropdown. A native <select> draws its open list with
 * the operating system's look, which cannot be themed, so the list is ours:
 * a button that opens a listbox. Arrow keys, Home/End, Enter, Space and Escape
 * work as in a native select, and a click outside closes it.
 */
export function Select<T extends string>({ value, onChange, options, label, className, disabled = false, compact = false }: SelectProps<T>) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const id = useId();
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
    const selected = options[selectedIndex];

    useEffect(() => {
        if (!open) return;
        listRef.current?.focus();
        const closeOutside = (event: Event) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("pointerdown", closeOutside);
        return () => document.removeEventListener("pointerdown", closeOutside);
    }, [open]);

    const show = () => {
        setActive(selectedIndex);
        setOpen(true);
    };

    const close = () => {
        setOpen(false);
        buttonRef.current?.focus();
    };

    const choose = (index: number) => {
        const option = options[index];
        if (option && option.value !== value) onChange(option.value);
        close();
    };

    const onButtonKeyDown = (event: React.KeyboardEvent) => {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
            event.preventDefault();
            show();
        }
    };

    const onListKeyDown = (event: React.KeyboardEvent) => {
        const last = options.length - 1;
        const moves: Record<string, number> = {
            ArrowDown: Math.min(active + 1, last),
            ArrowUp: Math.max(active - 1, 0),
            Home: 0,
            End: last,
        };
        if (event.key in moves) {
            event.preventDefault();
            setActive(moves[event.key]);
        } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(active);
        } else if (event.key === "Escape") {
            event.preventDefault();
            close();
        } else if (event.key === "Tab") {
            setOpen(false);
        }
    };

    return (
        <div ref={containerRef} className={cn("relative", className)}>
            <button
                ref={buttonRef}
                type="button"
                disabled={disabled}
                onClick={() => (open ? close() : show())}
                onKeyDown={onButtonKeyDown}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? `${id}-list` : undefined}
                aria-label={`${label}: ${selected?.label ?? ""}`}
                className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-surface pl-3 pr-2.5 text-left text-ink transition-colors",
                    compact ? "h-9 text-[13px] font-medium" : "h-10 text-sm",
                    "hover:border-ink-subtle focus:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand-line",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                    open ? "border-brand ring-2 ring-brand-line" : "border-line-strong",
                )}
            >
                <span className="truncate">{selected?.label}</span>
                <ChevronDown className={cn("size-4 shrink-0 text-ink-subtle transition-transform", open && "rotate-180 text-brand")} aria-hidden />
            </button>

            {open && (
                <ul
                    ref={listRef}
                    id={`${id}-list`}
                    role="listbox"
                    tabIndex={-1}
                    aria-label={label}
                    aria-activedescendant={`${id}-option-${active}`}
                    onKeyDown={onListKeyDown}
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-1.5 min-w-full animate-fade-in overflow-hidden rounded-lg border border-line-strong bg-surface-raised p-1 shadow-pop outline-none"
                >
                    {options.map((option, index) => {
                        const isSelected = option.value === value;
                        return (
                            <li
                                key={option.value}
                                id={`${id}-option-${index}`}
                                role="option"
                                aria-selected={isSelected}
                                onPointerMove={() => setActive(index)}
                                onClick={() => choose(index)}
                                className={cn(
                                    "flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded px-3 py-2 text-sm transition-colors",
                                    index === active ? "bg-canvas-accent text-brand" : "text-ink",
                                    isSelected && "font-semibold",
                                )}
                            >
                                {option.label}
                                <Check className={cn("size-4 shrink-0 text-brand", !isSelected && "invisible")} aria-hidden />
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

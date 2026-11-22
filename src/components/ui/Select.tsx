"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";

export interface SelectOption<T extends string> {
    value: T;
    label: string;
}

export type SelectSize = "xs" | "sm" | "md" | "lg" | "xl";

const TRIGGER_SIZES: Record<SelectSize, string> = {
    xs: "h-7 gap-1 rounded pl-2 pr-1.5 text-[11px]",
    sm: "h-8 gap-1.5 rounded-md pl-2.5 pr-2 text-xs",
    md: "h-9 gap-2 rounded-lg pl-3 pr-2.5 text-[13px] font-medium",
    lg: "h-10 gap-2 rounded-lg pl-3 pr-2.5 text-sm",
    /** As tall as the form Input, for selects among its fields. */
    xl: "h-11 gap-2 rounded-lg pl-4 pr-3 text-sm",
};

const OPTION_SIZES: Record<SelectSize, string> = {
    xs: "px-2.5 py-1.5 text-xs",
    sm: "px-2.5 py-1.5 text-xs",
    md: "px-3 py-2 text-[13px]",
    lg: "px-3 py-2 text-sm",
    xl: "px-3 py-2 text-sm",
};

/** Space between the control and its list, and kept free at the window's edges. */
const GAP = 6;
const EDGE = 8;
const MAX_LIST_HEIGHT = 288;

interface SelectProps<T extends string> {
    value: T;
    onChange: (value: T) => void;
    options: SelectOption<T>[];
    /** Announced by screen readers, since the control shows only the chosen option. */
    label: string;
    className?: string;
    disabled?: boolean;
    size?: SelectSize;
    /** Shown while the value matches no option, such as an empty choice in a form. */
    placeholder?: string;
    /** Submits the value with the surrounding form, as a native select would. */
    name?: string;
}

/**
 * A styled single-choice dropdown. A native <select> draws its open list with
 * the operating system's look, which cannot be themed, so the list is ours:
 * a button that opens a listbox. Arrow keys, Home/End, Enter, Space, Escape and
 * typing a letter work as in a native select, and a click outside closes it.
 *
 * The list is rendered into the document body at a fixed position, so a dialog
 * or a scrolling panel never clips it, and it opens upwards when there is more
 * room above the control than below.
 */
export function Select<T extends string>({
    value,
    onChange,
    options,
    label,
    className,
    disabled = false,
    size = "lg",
    placeholder,
    name,
}: SelectProps<T>) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const id = useId();
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const selectedIndex = options.findIndex((option) => option.value === value);
    const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
    const shown = selected?.label ?? placeholder ?? "";

    // Places the list under the control (or above it when that has more room), lined up with its
    // right edge. Written straight to the element so following the page as it scrolls needs no render.
    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const button = buttonRef.current;
            const list = listRef.current;
            if (!button || !list) return;
            const rect = button.getBoundingClientRect();
            const viewWidth = document.documentElement.clientWidth;
            const viewHeight = window.innerHeight;
            list.style.minWidth = `${rect.width}px`;
            list.style.maxWidth = `${viewWidth - 2 * EDGE}px`;
            const below = viewHeight - rect.bottom - GAP - EDGE;
            const above = rect.top - GAP - EDGE;
            const upwards = Math.min(list.scrollHeight, MAX_LIST_HEIGHT) > below && above > below;
            list.style.maxHeight = `${Math.max(96, Math.min(MAX_LIST_HEIGHT, upwards ? above : below))}px`;
            list.style.top = upwards ? "" : `${rect.bottom + GAP}px`;
            list.style.bottom = upwards ? `${viewHeight - rect.top + GAP}px` : "";
            const width = list.offsetWidth;
            list.style.left = `${Math.max(EDGE, Math.min(rect.right - width, viewWidth - EDGE - width))}px`;
        };
        place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        listRef.current?.focus();
        const closeOutside = (event: Event) => {
            const target = event.target as Node;
            if (!containerRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
        };
        // Escape closes only the list: caught before a dialog's own Escape handler can close the dialog.
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            buttonRef.current?.focus();
        };
        document.addEventListener("pointerdown", closeOutside);
        window.addEventListener("keydown", closeOnEscape, true);
        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            window.removeEventListener("keydown", closeOnEscape, true);
        };
    }, [open]);

    useEffect(() => {
        if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
    }, [active, id, open]);

    const show = () => {
        setActive(Math.max(0, selectedIndex));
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
        if (["ArrowDown", "ArrowUp", t("Enter"), " "].includes(event.key)) {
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
            PageDown: Math.min(active + 8, last),
            PageUp: Math.max(active - 8, 0),
        };
        if (event.key in moves) {
            event.preventDefault();
            setActive(moves[event.key]);
        } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(active);
        } else if (event.key === "Tab") {
            // Focus goes back to the control first, so Tab carries on from there as with a native select.
            close();
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            // Typing a letter moves to the next option that starts with it.
            const letter = event.key.toLocaleLowerCase();
            const next = options.findIndex((option, index) => index > active && option.label.toLocaleLowerCase().startsWith(letter));
            const first = options.findIndex((option) => option.label.toLocaleLowerCase().startsWith(letter));
            if (next >= 0 || first >= 0) setActive(next >= 0 ? next : first);
        }
    };

    return (
        <div ref={containerRef} className={cn("relative", className)}>
            {name && <input type="hidden" name={name} value={value} />}
            <button
                ref={buttonRef}
                type="button"
                disabled={disabled}
                onClick={() => (open ? close() : show())}
                onKeyDown={onButtonKeyDown}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? `${id}-list` : undefined}
                aria-label={`${label}: ${shown}`}
                className={cn(
                    "flex w-full cursor-pointer items-center justify-between border bg-surface text-left text-ink transition-colors",
                    TRIGGER_SIZES[size],
                    "hover:border-ink-subtle focus:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand-line",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                    open ? "border-brand ring-2 ring-brand-line" : "border-line-strong",
                )}
            >
                <span className={cn("truncate", !selected && "text-ink-subtle")}>{shown}</span>
                <ChevronDown
                    className={cn("shrink-0 text-ink-subtle transition-transform", size === "xs" ? "size-3.5" : "size-4", open && "rotate-180 text-brand")}
                    aria-hidden
                />
            </button>

            {open &&
                createPortal(
                    <ul
                        ref={listRef}
                        id={`${id}-list`}
                        role="listbox"
                        tabIndex={-1}
                        aria-label={label}
                        aria-activedescendant={`${id}-option-${active}`}
                        onKeyDown={onListKeyDown}
                        className="scrollbar-slim fixed z-[var(--z-popover)] animate-fade-in overflow-y-auto rounded-lg border border-line-strong bg-surface-raised p-1 shadow-pop outline-none"
                    >
                        {options.map((option, index) => {
                            const isSelected = option.value === value;
                            return (
                                <li
                                    key={option.value}
                                    id={`${id}-option-${index}`}
                                    role="option"
                                    aria-selected={isSelected}
                                    title={option.label}
                                    onPointerMove={() => setActive(index)}
                                    onClick={() => choose(index)}
                                    className={cn(
                                        "flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded transition-colors",
                                        OPTION_SIZES[size],
                                        index === active ? "bg-canvas-accent text-brand" : "text-ink",
                                        isSelected && "font-semibold",
                                    )}
                                >
                                    <span className="min-w-0 truncate">{option.label}</span>
                                    <Check className={cn("size-4 shrink-0 text-brand", !isSelected && "invisible")} aria-hidden />
                                </li>
                            );
                        })}
                    </ul>,
                    document.body,
                )}
        </div>
    );
}

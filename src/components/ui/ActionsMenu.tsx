'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

export interface MenuAction {
    label: string;
    icon: LucideIcon;
    onSelect: () => void;
    tone?: 'default' | 'danger';
    /** Shown disabled with this reason as its tooltip. */
    disabledReason?: string;
}

const MENU_WIDTH = 208;
const MARGIN = 8;

/**
 * A row's "…" menu: the row's actions, labelled without the row's name. It is fixed
 * to the viewport so the table's scroll box
 * cannot clip it. Focus moves in only when it is opened from the keyboard, so
 * a pointer user sees an item highlighted on hover, never before.
 */
export function ActionsMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
    const { t } = useT();
    const [open, setOpen] = useState<{ fromKeyboard: boolean } | null>(null);
    const menuId = useId();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const trigger = triggerRef.current;
        const menu = menuRef.current;
        if (!open || !trigger || !menu) return;

        const anchor = trigger.getBoundingClientRect();
        // As wide as its longest item (labels run longer in some languages), never narrower than the default.
        const { height, width } = menu.getBoundingClientRect();
        const fitsBelow = anchor.bottom + 4 + height <= window.innerHeight - MARGIN;
        menu.style.left = `${Math.max(MARGIN, Math.min(anchor.right - width, window.innerWidth - width - MARGIN))}px`;
        menu.style.top = `${fitsBelow ? anchor.bottom + 4 : Math.max(MARGIN, anchor.top - 4 - height)}px`;
    }, [open]);

    useEffect(() => {
        if (!open) return;
        if (open.fromKeyboard) {
            menuRef.current?.querySelector<HTMLButtonElement>('[role=menuitem]:not(:disabled)')?.focus();
        }

        const close = () => setOpen(null);
        const closeOutside = (event: Event) => {
            const target = event.target as Node;
            if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) close();
        };
        document.addEventListener('pointerdown', closeOutside);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [open]);

    const closeToTrigger = () => {
        setOpen(null);
        triggerRef.current?.focus();
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape' || event.key === 'Tab') {
            closeToTrigger();
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)') ?? []);
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            const next =
                event.key === 'Home' ? 0
                    : event.key === 'End' ? items.length - 1
                        : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
        }
    };

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                // `detail` is 0 when Enter or Space pressed the button.
                onClick={(event) => setOpen((current) => (current ? null : { fromKeyboard: event.detail === 0 }))}
                aria-label={label}
                title={t("Options")}
                aria-haspopup="menu"
                aria-expanded={Boolean(open)}
                aria-controls={open ? menuId : undefined}
                className={cn(
                    'grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-canvas-accent hover:text-brand',
                    open && 'bg-canvas-accent text-brand'
                )}
            >
                <MoreHorizontal className="size-[18px]" aria-hidden />
            </button>

            {open && (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label={label}
                    onKeyDown={onKeyDown}
                    style={{ minWidth: MENU_WIDTH, maxWidth: `calc(100vw - ${2 * MARGIN}px)` }}
                    className="fixed z-[var(--z-dropdown)] animate-fade-in rounded-lg border border-line-strong bg-surface-raised p-1 shadow-pop"
                >
                    {actions.map(({ label: itemLabel, icon: Icon, onSelect, tone = 'default', disabledReason }) => (
                        <button
                            key={itemLabel}
                            type="button"
                            role="menuitem"
                            disabled={Boolean(disabledReason)}
                            title={disabledReason}
                            onClick={() => {
                                setOpen(null);
                                onSelect();
                            }}
                            className={cn(
                                'flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 py-2 text-left text-[13px] font-medium outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                                tone === 'danger'
                                    ? 'text-danger-ink enabled:hover:bg-danger-soft focus-visible:bg-danger-soft'
                                    : 'text-ink enabled:hover:bg-canvas-accent enabled:hover:text-brand focus-visible:bg-canvas-accent focus-visible:text-brand'
                            )}
                        >
                            <Icon className="size-4 shrink-0" aria-hidden />
                            {t(itemLabel)}
                        </button>
                    ))}
                </div>
            )}
        </>
    );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import { conferenceService } from '../services/conference.service';
import type { AppNotification } from '../types/conference.type';
import { useT } from '@/lib/i18n';

const POLL_INTERVAL_MS = 30_000;

/**
 * In-app stand-in for the e-mails the workflow sends (new submission for the
 * advisor, review decision for the group). Polls, and refreshes on focus.
 */
export function NotificationBell() {
    const { t, locale } = useT();
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        try {
            const response = await conferenceService.listNotifications();
            setNotifications(response.notifications);
        } catch {
            // Notifications are a convenience; never break the page over them.
        }
    }, []);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => void load(), 0);
        const intervalId = window.setInterval(() => void load(), POLL_INTERVAL_MS);
        const handleFocus = () => void load();
        window.addEventListener('focus', handleFocus);
        return () => {
            window.clearTimeout(timeoutId);
            window.clearInterval(intervalId);
            window.removeEventListener('focus', handleFocus);
        };
    }, [load]);

    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) setIsOpen(false);
        };
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };
        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen]);

    const unread = notifications.filter((item) => !item.read).length;

    const markRead = (ids?: string[]) => {
        setNotifications((current) =>
            current.map((item) => (!ids || ids.includes(item.id) ? { ...item, read: true } : item))
        );
        void conferenceService.markNotificationsRead(ids).catch(() => undefined);
    };

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setIsOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-label={unread ? t("Notifications, {count} unread", { count: unread }) : t("Notifications")}
                className="relative grid size-9 cursor-pointer place-items-center rounded-full text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
            >
                <Bell className="size-[18px]" aria-hidden />
                {unread > 0 && (
                    <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-danger-fg">
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>

            {isOpen && (
                <div
                    role="menu"
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-2 w-80 animate-fade-in overflow-hidden rounded-xl border border-line-strong bg-surface-raised shadow-pop"
                >
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                        <p className="text-sm font-semibold text-ink">{t("Notifications")}</p>
                        {unread > 0 && (
                            <button
                                type="button"
                                onClick={() => markRead()}
                                className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-brand hover:underline"
                            >
                                <CheckCheck className="size-3.5" aria-hidden />{" "}{t("Mark all as read")}</button>
                        )}
                    </div>

                    {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-[13px] text-ink-muted">{t("No notifications yet.")}</p>
                    ) : (
                        <ul className="scrollbar-slim max-h-96 divide-y divide-line overflow-y-auto">
                            {notifications.map((item) => (
                                <li key={item.id}>
                                    <Link
                                        href={item.href}
                                        role="menuitem"
                                        onClick={() => {
                                            markRead([item.id]);
                                            setIsOpen(false);
                                        }}
                                        className={cn(
                                            'flex gap-2.5 px-4 py-3 transition-colors hover:bg-surface-muted',
                                            !item.read && 'bg-brand-soft/40'
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'mt-1.5 size-2 shrink-0 rounded-full',
                                                item.read ? 'bg-transparent' : 'bg-brand'
                                            )}
                                            aria-hidden
                                        />
                                        <span className="min-w-0">
                                            <span className="block text-[13px] font-semibold leading-snug text-ink">
                                                {item.title}
                                            </span>
                                            <span className="mt-0.5 line-clamp-2 block text-[12px] text-ink-muted">
                                                {item.body}
                                            </span>
                                            <span className="mt-1 block text-[11px] text-ink-subtle">
                                                {formatRelativeTime(item.createdAt, locale)}
                                            </span>
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}

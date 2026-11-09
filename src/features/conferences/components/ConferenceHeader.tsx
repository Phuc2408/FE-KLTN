'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { getInitials } from '@/lib/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { NotificationBell } from './NotificationBell';

/** Where the back button leads, and how it is announced since it has no text. */
interface BackLink {
    href: string;
    label: string;
}

export const BACK_TO_PROJECTS: BackLink = { href: '/dashboard', label: 'Quay lại Dự án' };
export const BACK_TO_CONFERENCES: BackLink = { href: '/conferences', label: 'Quay lại danh sách hội nghị' };

interface ConferenceHeaderProps {
    title?: string;
    subtitle?: string;
    back?: BackLink;
}

/**
 * Chrome band shared by the conference pages, laid out like the editor header:
 * back button, lab mark, then the page's name. With no breadcrumb, the back
 * button is how a reader moves up, so each page points it at its parent.
 */
export function ConferenceHeader({
    title = 'Hội nghị',
    subtitle = 'FTISU · LaTeX Studio',
    back = BACK_TO_PROJECTS,
}: ConferenceHeaderProps) {
    const { user } = useAuthStore();
    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');

    return (
        <header className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome">
            <div className="flex h-14 items-center justify-between gap-4 px-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                    <Link
                        href={back.href}
                        aria-label={back.label}
                        title={back.label}
                        className="grid size-8 shrink-0 place-items-center rounded text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
                    >
                        <ChevronLeft className="size-5" aria-hidden />
                    </Link>

                    <Logo size="sm" markOnly className="shrink-0" />

                    <div className="ml-1 hidden min-w-0 flex-col leading-tight sm:flex">
                        <span title={title} className="truncate text-[13px] font-semibold text-ink">
                            {title}
                        </span>
                        <span title={subtitle} className="truncate text-[11px] text-ink-subtle">
                            {subtitle}
                        </span>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <NotificationBell />
                    <span
                        title={fullName || user?.email}
                        className="grid size-9 place-items-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand-soft-ink"
                    >
                        {getInitials(user?.first_name, user?.last_name)}
                    </span>
                </div>
            </div>
        </header>
    );
}

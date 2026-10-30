'use client';

import Link from 'next/link';
import { ChevronRight, FolderOpen, GraduationCap } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { getInitials } from '@/lib/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { NotificationBell } from './NotificationBell';

interface Crumb {
    label: string;
    href?: string;
}

/** Chrome band shared by the conference pages, with a breadcrumb trail. */
export function ConferenceHeader({ crumbs = [] }: { crumbs?: Crumb[] }) {
    const { user } = useAuthStore();
    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');

    return (
        <header className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome">
            <div className="flex h-16 items-center gap-4 px-5 sm:px-8">
                <Link href="/" aria-label="Về trang chủ LaTeX Studio" className="shrink-0 rounded">
                    <Logo size="md" subtitle="Hội nghị" />
                </Link>

                <nav aria-label="Đường dẫn điều hướng" className="hidden min-w-0 flex-1 items-center gap-1.5 text-[13px] md:flex">
                    <Link href="/conferences" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-chrome-ink hover:text-brand">
                        <GraduationCap className="size-4" aria-hidden /> Hội nghị
                    </Link>
                    {crumbs.map((crumb) => (
                        <span key={crumb.label} className="flex min-w-0 items-center gap-1.5">
                            <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                            {crumb.href ? (
                                <Link href={crumb.href} className="truncate font-medium text-chrome-ink hover:text-brand">
                                    {crumb.label}
                                </Link>
                            ) : (
                                <span className="truncate font-semibold text-ink">{crumb.label}</span>
                            )}
                        </span>
                    ))}
                </nav>

                <div className="ml-auto flex items-center gap-2">
                    <Link
                        href="/dashboard"
                        className="inline-flex h-9 items-center gap-1.5 rounded px-3 text-[13px] font-medium text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
                    >
                        <FolderOpen className="size-4" aria-hidden />
                        <span className="hidden sm:inline">Dự án</span>
                    </Link>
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

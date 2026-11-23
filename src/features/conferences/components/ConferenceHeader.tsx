'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Logo } from '@/components/Logo';
import { AccountMenu } from '@/features/auth/components/AccountMenu';
import { NotificationBell } from './NotificationBell';
import { cn } from '@/lib/cn';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { msg, useT } from '@/lib/i18n';

/** Where the back button leads, and how it is announced since it has no text. */
interface BackLink {
    href: string;
    label: string;
}

export const BACK_TO_PROJECTS: BackLink = { href: '/dashboard', label: msg("Back to projects") };
export const BACK_TO_CONFERENCES: BackLink = { href: '/conferences', label: msg("Back to conferences") };

interface ConferenceHeaderProps {
    back?: BackLink;
}

/**
 * Frame of the conference pages, built like the dashboard's: the header stays
 * put and only the content below it scrolls. A page that scrolled as a whole
 * would grow a scrollbar beside the header once it got long, pushing the bell
 * and the account menu off the spot they hold on the dashboard.
 */
export function ConferencePage({
    back,
    scrollRef,
    children,
}: {
    back?: BackLink;
    /** The scrolling area, e.g. to return to the top when the page changes. */
    scrollRef?: React.Ref<HTMLDivElement>;
    children: React.ReactNode;
}) {
    const { administration } = useConferenceWorkspace();
    if (administration) {
        return <div ref={scrollRef} className="relative">{back && <ConferenceHeader back={back} />}{children}</div>;
    }
    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-canvas">
            <ConferenceHeader back={back} />
            <div ref={scrollRef} className="scrollbar-slim relative min-h-0 flex-1 overflow-y-auto">
                {children}
            </div>
        </div>
    );
}

/** Navigation and account controls; each page owns its title in the main content. */
export function ConferenceHeader({ back = BACK_TO_PROJECTS }: ConferenceHeaderProps) {
    const { t } = useT();
    const { administration, basePath } = useConferenceWorkspace();
    if (administration) {
        return (
            <div className="mb-4 shrink-0">
                <Link href={back.href.replace(/^\/conferences(?=\/|$)/, basePath)} className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-ink-muted hover:text-brand focus-visible:ring-2 focus-visible:ring-brand-line">
                    <ChevronLeft className="size-4" aria-hidden />
                    {t(back.label)}
                </Link>
            </div>
        );
    }
    return (
        // 4rem tall, like the dashboard and administration headers, so moving between them does not shift the page.
        <header className="sticky top-0 z-[var(--z-header)] flex h-16 shrink-0 items-center border-b border-chrome-line bg-chrome/95 backdrop-blur-md shadow-2xs transition-all duration-200">
            <div className="flex w-full items-center justify-between gap-4 px-5 sm:px-8">
                <div className="flex min-w-0 items-center gap-4">
                    <Link
                        href={back.href}
                        aria-label={t(back.label)}
                        title={t(back.label)}
                        className="grid size-9 shrink-0 place-items-center rounded-xl border border-line/60 bg-surface text-ink-muted shadow-2xs transition-all hover:border-brand-line hover:bg-canvas-accent hover:text-brand hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-line"
                    >
                        <ChevronLeft className="size-5" aria-hidden />
                    </Link>
                    <Logo size="md" className="hidden shrink-0 lg:flex" />
                </div>

                {/* Same padding and spacing as the dashboard header, so the account sits in the same place. */}
                <div className="flex shrink-0 items-center gap-2">
                    <LanguageSwitcher />
                    <NotificationBell />
                    <AccountMenu />
                </div>
            </div>
        </header>
    );
}

/** AdminShell owns the main landmark and padding in the administration workspace. */
export function ConferenceContent({ children, className }: { children: React.ReactNode; className?: string }) {
    const { administration } = useConferenceWorkspace();
    const Content = administration ? 'section' : 'main';
    return (
        <Content id={administration ? undefined : 'main-content'} className={cn('mx-auto w-full', !administration && 'max-w-6xl px-5 py-8 sm:px-8', className)}>
            {children}
        </Content>
    );
}

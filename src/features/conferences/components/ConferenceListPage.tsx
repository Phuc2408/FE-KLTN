'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight,
    CalendarClock,
    FileCheck2,
    FileClock,
    Files,
    GraduationCap,
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Trash2,
    UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { paginate, Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { normalizeForSearch } from '@/lib/format';
import { canCreateConference } from '@/lib/permissions';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import type { ConferenceSummary } from '../types/conference.type';
import { conferenceErrorMessage, deleteConferenceConfirmation, formatDeadline } from '../utils/paper';
import { ConferenceContent, ConferencePage } from './ConferenceHeader';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';
import { ReviewerList } from './ReviewerList';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { useT } from '@/lib/i18n';

/** Fills whole rows in the one, two and three column layouts. */
const CONFERENCES_PER_PAGE = 12;

export default function ConferenceListPage() {
    const { t } = useT();
    const { administration } = useConferenceWorkspace();
    const user = useAuthStore((state) => state.user);
    const canCreate = canCreateConference(user);
    const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const scrollRef = useRef<HTMLDivElement>(null);
    const [editing, setEditing] = useState<ConferenceSummary | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const { confirm, confirmDialog } = useConfirmDialog();

    const matches = useMemo(() => {
        const term = normalizeForSearch(query);
        return term
            ? conferences.filter((conference) =>
                  normalizeForSearch(`${conference.name} ${conference.reviewers.map(reviewer => `${reviewer.name} ${reviewer.email}`).join(' ')}`).includes(term)
              )
            : conferences;
    }, [conferences, query]);

    const { currentPage, pageCount, pageItems } = paginate(matches, page, CONFERENCES_PER_PAGE);

    const changeQuery = (value: string) => {
        setQuery(value);
        setPage(1);
    };

    const changePage = (nextPage: number) => {
        setPage(nextPage);
        if (administration) window.scrollTo({ top: 0, behavior: 'instant' });
        else scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    };

    const load = useCallback(async () => {
        try {
            const response = await conferenceService.list();
            setConferences(response.conferences);
            setError(null);
        } catch (loadError) {
            setError(conferenceErrorMessage(loadError, t("Could not load the conferences.")));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        void load();
    }, [load]);

    const deleteConference = async (conference: ConferenceSummary) => {
        if (!(await confirm(deleteConferenceConfirmation(conference.name)))) return;

        setDeletingId(conference.id);
        try {
            await conferenceService.remove(conference.id);
            setConferences((current) => current.filter((item) => item.id !== conference.id));
            setError(null);
        } catch (deleteError) {
            setError(conferenceErrorMessage(deleteError, t("Could not delete the conference.")));
        } finally {
            setDeletingId(null);
        }
    };

    const stats = useMemo(() => {
        const totalConferences = conferences.length;
        const totalPapers = conferences.reduce((sum, c) => sum + c.paperCount, 0);
        const pendingReviews = conferences.reduce((sum, c) => sum + c.pendingCount, 0);
        const approvedPapers = conferences.reduce((sum, c) => sum + c.approvedCount, 0);
        return { totalConferences, totalPapers, pendingReviews, approvedPapers };
    }, [conferences]);

    return (
        <ConferencePage scrollRef={scrollRef}>
            <ConferenceContent>
                {/* Hero Header: Solid white card with high contrast against the canvas background */}
                <div className="rounded-2xl border border-line-strong bg-surface p-6 sm:p-8 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="max-w-2xl">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-semibold text-ink-muted">
                                <GraduationCap className="size-3.5 text-brand" aria-hidden />{t("Conferences & research")}</div>
                            <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                                {administration ? t("Conference management") : t("Conferences")}
                            </h1>
                            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                                {administration ? t("Create conferences, manage student groups, assign lecturers and follow the review progress.") : t("Write your paper, get your lecturers’ comments right on the PDF, revise and receive the final version, with no emails back and forth.")}
                            </p>
                        </div>
                        {canCreate && (
                            <Button size="lg" onClick={() => setIsCreating(true)} className="shrink-0 shadow-xs transition-all hover:shadow-sm">
                                <Plus className="size-4" aria-hidden />{t("New conference")}</Button>
                        )}
                    </div>

                    {!loading && conferences.length > 0 && (
                        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-4">
                            <div className="rounded-xl border border-line bg-surface-muted/60 p-3.5 shadow-2xs">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">{t("Conferences")}</span>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-ink">{stats.totalConferences}</p>
                            </div>
                            <div className="rounded-xl border border-line bg-surface-muted/60 p-3.5 shadow-2xs">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">{t("Papers")}</span>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-ink">{stats.totalPapers}</p>
                            </div>
                            <div className={cn(
                                'rounded-xl border p-3.5 shadow-2xs transition-colors',
                                stats.pendingReviews > 0 ? 'border-warn-line bg-warn-soft text-warn-ink' : 'border-line bg-surface-muted/60 text-ink'
                            )}>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">{t("Awaiting review")}</span>
                                <p className="mt-1 text-2xl font-bold tracking-tight">{stats.pendingReviews}</p>
                            </div>
                            <div className="rounded-xl border border-line bg-surface-muted/60 p-3.5 shadow-2xs">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">{t("Approved")}</span>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-ink">{stats.approvedPapers}</p>
                            </div>
                        </div>
                    )}
                </div>

                {(loading || conferences.length > 0) && (
                    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <SearchInput
                            value={query}
                            onChange={changeQuery}
                            placeholder={t("Search by conference or lecturer…")}
                            label={t("Search conferences")}
                            className="w-full sm:max-w-lg"
                        />
                        {!loading && matches.length > 0 && (
                            <span className="text-xs font-medium text-ink-muted shrink-0">{t("Showing")}{" "}<strong>{matches.length}</strong> {matches.length === 1 ? 'conference' : 'conferences'}
                            </span>
                        )}
                    </div>
                )}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} className="mt-6" />

                {loading ? (
                    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((item) => (
                            <div key={item} className="h-48 animate-shimmer rounded-2xl border border-line bg-canvas-accent" />
                        ))}
                    </div>
                ) : conferences.length === 0 ? (
                    <EmptyState canCreate={canCreate} />
                ) : matches.length === 0 ? (
                    <NoMatches />
                ) : (
                    <>
                        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {pageItems.map((conference) => (
                                <ConferenceCard
                                    key={conference.id}
                                    conference={conference}
                                    deleting={deletingId === conference.id}
                                    onEdit={() => setEditing(conference)}
                                    onDelete={() => void deleteConference(conference)}
                                />
                            ))}
                        </div>

                        <div className="relative mt-8">
                            <Pagination page={currentPage} pageCount={pageCount} onPageChange={changePage} />
                            <p role="status" className="sr-only">{t("Page {currentPage} of {pageCount}, {matchesCount} conferences in total", { currentPage, pageCount, matchesCount: matches.length })}</p>
                        </div>
                    </>
                )}
            </ConferenceContent>

            {canCreate && isCreating && <ConferenceSettingsDialog onClose={() => setIsCreating(false)} />}
            {editing && (
                <ConferenceSettingsDialog
                    conference={editing}
                    onClose={() => setEditing(null)}
                    onSaved={(saved) =>
                        // The save returns the settings only, so the paper counts are kept.
                        setConferences((current) =>
                            current.map((item) => (item.id === saved.id ? { ...item, ...saved } : item))
                        )
                    }
                />
            )}
            {confirmDialog}
        </ConferencePage>
    );
}

function ConferenceCard({
    conference,
    deleting,
    onEdit,
    onDelete,
}: {
    conference: ConferenceSummary;
    deleting: boolean;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const { t } = useT();
    const { basePath } = useConferenceWorkspace();
    const deadline = formatDeadline(conference.deadline);
    const isAdvisor = conference.currentUserRole === 'advisor';
    const canManage = conference.currentUserRole === 'admin';

    return (
        // The link stretches over the card through its ::after, because buttons cannot sit inside a link.
        <article className="group relative flex flex-col rounded-2xl border border-line-strong bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-brand/70 hover:shadow-pop">
            <div className="flex items-start justify-between gap-3">
                <h2
                    title={conference.name}
                    className="line-clamp-2 min-w-0 font-display text-lg font-bold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-brand transition-colors"
                >
                    <Link href={`${basePath}/${conference.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
                        {conference.name}
                    </Link>
                </h2>
                <div className="flex shrink-0 items-start gap-1.5">
                    {/* Every card in the administration is the admin's, so the role would only repeat itself. */}
                    {!canManage && (
                        <span
                            className={cn(
                                'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold border',
                                isAdvisor ? 'bg-accent-soft text-accent-soft-ink border-accent-line/40' : 'bg-surface-muted text-ink-muted border-line'
                            )}
                        >
                            {isAdvisor ? t("Reviewer") : t("Author")}
                        </span>
                    )}
                    {canManage && (
                        <ConferenceCardMenu name={conference.name} busy={deleting} onEdit={onEdit} onDelete={onDelete} />
                    )}
                </div>
            </div>

            <div className="mt-1.5 flex min-w-0 items-center gap-1 text-xs text-ink-muted">
                <UserRound className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                <span className="shrink-0">{t("Lecturers:")}</span>
                <ReviewerList reviewers={conference.reviewers} />
            </div>

            <p
                className={cn(
                    'mt-2.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium',
                    deadline.overdue
                        ? 'border-danger-line/60 bg-danger-soft/60 text-danger-ink'
                        : deadline.daysLeft !== null && deadline.daysLeft <= 7
                          ? 'border-warn-line/60 bg-warn-soft/60 text-warn-ink'
                          : 'border-line bg-surface-muted/60 text-ink-muted'
                )}
            >
                <CalendarClock className="size-3.5 shrink-0" aria-hidden />
                <span>{t("Deadline: {label}", { label: deadline.label })}{deadline.daysLeft !== null &&
                        (deadline.overdue ? ' · passed' : ` · ${deadline.daysLeft} ${deadline.daysLeft === 1 ? 'day' : 'days'} left`)}
                </span>
            </p>

            {conference.description && (
                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">{conference.description}</p>
            )}

            <div className="mt-auto grid grid-cols-3 gap-2 pt-5 text-center">
                <Stat icon={<Files className="size-3.5" aria-hidden />} value={conference.paperCount} label={t("Papers")} />
                <Stat
                    icon={<FileClock className="size-3.5" aria-hidden />}
                    value={conference.pendingCount}
                    label={t("Pending")}
                    highlight={isAdvisor && conference.pendingCount > 0}
                />
                <Stat icon={<FileCheck2 className="size-3.5" aria-hidden />} value={conference.approvedCount} label={t("Approved")} />
            </div>

            <div className="mt-3 flex items-center justify-end text-xs font-semibold text-brand opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                <span className="inline-flex items-center gap-1">{t("Open conference")}{" "}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
            </div>
        </article>
    );
}

/** Keyboard and dismissal behaviour follow CreateProjectMenu. */
function ConferenceCardMenu({
    name,
    busy,
    onEdit,
    onDelete,
}: {
    name: string;
    busy: boolean;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const menuId = useId();
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        menuRef.current?.querySelector<HTMLButtonElement>('[role=menuitem]')?.focus();
        const closeOutside = (event: Event) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', closeOutside);
        return () => document.removeEventListener('pointerdown', closeOutside);
    }, [open]);

    const close = () => {
        setOpen(false);
        triggerRef.current?.focus();
    };

    const choose = (action: () => void) => {
        close();
        action();
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (!open) return;
        if (event.key === 'Escape' || event.key === 'Tab') {
            close();
        } else if (['ArrowDown', 'ArrowUp', t("Home"), t("End")].includes(event.key)) {
            event.preventDefault();
            const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? []);
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            const next =
                event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? items.length - 1
                      : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
        }
    };

    const itemClass =
        'flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-left text-[13px] font-medium outline-none transition-colors';

    return (
        // Above the card's stretched link, and above neighbouring cards while open.
        <div ref={containerRef} onKeyDown={onKeyDown} className={cn('relative -my-0.5 -mr-1.5 shrink-0', open ? 'z-20' : 'z-10')}>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen((current) => !current)}
                disabled={busy}
                aria-label={t("Options for {name}", { name })}
                title={t("Options")}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                className={cn(
                    'grid size-7 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-canvas-accent hover:text-brand disabled:cursor-wait disabled:opacity-50',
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
                    aria-label={t("Options for {name}", { name })}
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-1 w-36 animate-fade-in rounded-lg border border-line-strong bg-surface-raised p-1 shadow-pop"
                >
                    <button
                        type="button"
                        role="menuitem"
                        aria-label={t("Edit {name}", { name })}
                        onClick={() => choose(onEdit)}
                        className={cn(itemClass, 'text-ink hover:bg-canvas-accent hover:text-brand focus-visible:bg-canvas-accent focus-visible:text-brand')}
                    >
                        <Pencil className="size-4" aria-hidden />{t("Edit")}</button>
                    <button
                        type="button"
                        role="menuitem"
                        aria-label={t("Delete {name}", { name })}
                        onClick={() => choose(onDelete)}
                        className={cn(itemClass, 'text-danger-ink hover:bg-danger-soft focus-visible:bg-danger-soft')}
                    >
                        <Trash2 className="size-4" aria-hidden />{t("Delete")}</button>
                </div>
            )}
        </div>
    );
}

function Stat({
    icon,
    value,
    label,
    highlight = false,
}: {
    icon: React.ReactNode;
    value: number;
    label: string;
    highlight?: boolean;
}) {
    return (
        <div
            className={cn(
                'rounded-xl border px-2 py-2.5 transition-all shadow-2xs',
                highlight ? 'border-amber-200 bg-amber-50/90 text-amber-800' : 'border-slate-200/90 bg-slate-50/70 text-slate-600'
            )}
        >
            <span className="flex items-center justify-center gap-1.5 text-base font-bold tabular-nums text-slate-900">
                {icon}
                {value}
            </span>
            <span className="text-[11px] font-medium text-slate-500">{label}</span>
        </div>
    );
}

function NoMatches() {
    const { t } = useT();
    return (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-surface px-6 py-16 text-center shadow-xs">
            <span className="grid size-14 place-items-center rounded-2xl border border-slate-200 bg-slate-100 text-brand shadow-2xs">
                <Search className="size-6" aria-hidden />
            </span>
            <p className="mt-4 text-base font-semibold text-slate-900">{t("No conferences match")}</p>
            <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-slate-500">{t("Try another search, or clear it to see them all.")}</p>
        </div>
    );
}

function EmptyState({ canCreate }: { canCreate: boolean }) {
    const { t } = useT();
    const steps = [
        t("An administrator creates a conference: picks the template, deadline and page limit, assigns lecturers and invites the student groups."),
        t("Each group creates a project from the template, writes the paper, compiles it and clicks “Submit for review”."),
        t("Lecturers pin comments on the PDF; the group revises and submits a new version."),
        t("A PDF approved by every assigned lecturer becomes the FINAL version. Once it is submitted outside AIO, a lecturer marks it as submitted."),
    ];

    return (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-surface px-6 py-12 text-center shadow-xs">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl border border-slate-200 bg-slate-100 text-brand shadow-2xs">
                <GraduationCap className="size-8" aria-hidden />
            </span>
            <p className="mt-4 text-base font-bold text-slate-900">{t("No conferences yet")}</p>
            <ol className="mx-auto mt-6 max-w-lg space-y-2.5 text-left text-[13px] text-slate-600">
                {steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700">
                            {index + 1}
                        </span>
                        <span className="leading-snug">{step}</span>
                    </li>
                ))}
            </ol>
            {!canCreate && (
                <p className="mt-6 text-sm text-slate-500">{t("Students join through an administrator’s invitation; lecturers review the conferences an administrator assigns them.")}</p>
            )}
        </div>
    );
}

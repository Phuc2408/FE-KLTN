'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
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
import { ConferenceHeader } from './ConferenceHeader';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';

/** Fills whole rows in the one, two and three column layouts. */
const CONFERENCES_PER_PAGE = 12;

export default function ConferenceListPage() {
    const user = useAuthStore((state) => state.user);
    const canCreate = canCreateConference(user);
    const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const [editing, setEditing] = useState<ConferenceSummary | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const { confirm, confirmDialog } = useConfirmDialog();

    const matches = useMemo(() => {
        const term = normalizeForSearch(query);
        return term
            ? conferences.filter((conference) =>
                  normalizeForSearch(`${conference.name} ${conference.advisor.name}`).includes(term)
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
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const load = useCallback(async () => {
        try {
            const response = await conferenceService.list();
            setConferences(response.conferences);
            setError(null);
        } catch (loadError) {
            setError(conferenceErrorMessage(loadError, 'Không tải được danh sách hội nghị.'));
        } finally {
            setLoading(false);
        }
    }, []);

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
            setError(conferenceErrorMessage(deleteError, 'Không xoá được hội nghị.'));
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="min-h-dvh bg-canvas">
            <ConferenceHeader />

            <main id="main-content" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                            FTISU Research Lab · LaTeX Studio
                        </p>
                        <h1 className="mt-1 font-display text-[26px] font-bold tracking-tight text-ink">Hội nghị</h1>
                        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                            Viết bài, gửi thầy/cô góp ý ngay trên PDF, sửa và nhận bản final - không cần gửi mail qua lại.
                        </p>
                    </div>
                    {canCreate && (
                        <Button onClick={() => setIsCreating(true)}>
                            <Plus className="size-4" aria-hidden />
                            Tạo hội nghị
                        </Button>
                    )}
                </div>

                {(loading || conferences.length > 0) && (
                    <SearchInput
                        value={query}
                        onChange={changeQuery}
                        placeholder="Tìm theo tên hội nghị hoặc giảng viên…"
                        label="Tìm kiếm hội nghị"
                        className="mt-6 max-w-2xl"
                    />
                )}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} className="mt-6" />

                {loading ? (
                    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((item) => (
                            <div key={item} className="h-44 animate-shimmer rounded-xl border border-line bg-canvas-accent" />
                        ))}
                    </div>
                ) : conferences.length === 0 ? (
                    <EmptyState canCreate={canCreate} />
                ) : matches.length === 0 ? (
                    <NoMatches />
                ) : (
                    <>
                        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

                        <div className="relative mt-6">
                            <Pagination page={currentPage} pageCount={pageCount} onPageChange={changePage} />
                            <p role="status" className="sr-only">
                                Trang {currentPage} trên {pageCount}, tổng {matches.length} hội nghị
                            </p>
                        </div>
                    </>
                )}
            </main>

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
        </div>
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
    const deadline = formatDeadline(conference.deadline);
    const isAdvisor = conference.currentUserRole === 'advisor';

    return (
        // The link stretches over the card through its ::after, because buttons cannot sit inside a link.
        <article className="group relative flex flex-col rounded-xl border border-line-strong bg-surface p-5 shadow-card transition-all hover:border-brand hover:shadow-pop">
            <div className="flex items-start justify-between gap-3">
                <h2
                    title={conference.name}
                    className="line-clamp-3 min-w-0 font-display text-lg font-bold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-brand"
                >
                    <Link href={`/conferences/${conference.id}`} className="after:absolute after:inset-0 after:rounded-xl">
                        {conference.name}
                    </Link>
                </h2>
                <div className="flex shrink-0 items-start gap-1.5">
                    <span
                        className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            isAdvisor ? 'bg-accent-soft text-accent-soft-ink' : 'bg-surface-muted text-ink-muted'
                        )}
                    >
                        {isAdvisor ? 'Bạn hướng dẫn' : 'Tác giả'}
                    </span>
                    {isAdvisor && (
                        <ConferenceCardMenu name={conference.name} busy={deleting} onEdit={onEdit} onDelete={onDelete} />
                    )}
                </div>
            </div>

            <p
                className={cn(
                    'mt-2 inline-flex items-center gap-1.5 text-[13px]',
                    deadline.overdue ? 'text-danger-ink' : 'text-ink-muted'
                )}
            >
                <CalendarClock className="size-4" aria-hidden />
                Deadline: {deadline.label}
                {deadline.daysLeft !== null &&
                    (deadline.overdue ? ' · đã qua' : ` · còn ${deadline.daysLeft} ngày`)}
            </p>

            {conference.description && (
                <p className="mt-2 line-clamp-2 text-[13px] text-ink-muted">{conference.description}</p>
            )}

            <div className="mt-auto grid grid-cols-3 gap-2 pt-5 text-center">
                <Stat icon={<Files className="size-4" aria-hidden />} value={conference.paperCount} label="Bài" />
                <Stat
                    icon={<FileClock className="size-4" aria-hidden />}
                    value={conference.pendingCount}
                    label="Chờ duyệt"
                    highlight={isAdvisor && conference.pendingCount > 0}
                />
                <Stat icon={<FileCheck2 className="size-4" aria-hidden />} value={conference.approvedCount} label="Đã duyệt" />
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
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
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
                aria-label={`Tuỳ chọn ${name}`}
                title="Tuỳ chọn"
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
                    aria-label={`Tuỳ chọn ${name}`}
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-1 w-36 animate-fade-in rounded-lg border border-line-strong bg-surface-raised p-1 shadow-pop"
                >
                    <button
                        type="button"
                        role="menuitem"
                        aria-label={`Sửa ${name}`}
                        onClick={() => choose(onEdit)}
                        className={cn(itemClass, 'text-ink hover:bg-canvas-accent hover:text-brand focus-visible:bg-canvas-accent focus-visible:text-brand')}
                    >
                        <Pencil className="size-4" aria-hidden />
                        Sửa
                    </button>
                    <button
                        type="button"
                        role="menuitem"
                        aria-label={`Xoá ${name}`}
                        onClick={() => choose(onDelete)}
                        className={cn(itemClass, 'text-danger-ink hover:bg-danger-soft focus-visible:bg-danger-soft')}
                    >
                        <Trash2 className="size-4" aria-hidden />
                        Xoá
                    </button>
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
                'rounded-lg border px-2 py-2',
                highlight ? 'border-warn-line bg-warn-soft text-warn-ink' : 'border-line bg-surface-muted text-ink-muted'
            )}
        >
            <span className="flex items-center justify-center gap-1.5 text-base font-bold tabular-nums text-ink">
                {icon}
                {value}
            </span>
            <span className="text-[11px] font-medium">{label}</span>
        </div>
    );
}

function NoMatches() {
    return (
        <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
            <span className="grid size-14 place-items-center rounded-xl border border-line bg-canvas-accent text-brand">
                <Search className="size-6" aria-hidden />
            </span>
            <p className="mt-4 text-base font-semibold text-ink">Không có hội nghị nào khớp</p>
            <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-ink-muted">
                Thử từ khoá khác, hoặc xoá ô tìm kiếm để xem tất cả.
            </p>
        </div>
    );
}

function EmptyState({ canCreate }: { canCreate: boolean }) {
    const steps = [
        'Thầy/cô tạo hội nghị: chọn template LaTeX, đặt deadline, số trang và mời sinh viên (email hoặc link).',
        'Mỗi nhóm tạo project từ template, viết bài, Compile và bấm “Gửi thầy duyệt”.',
        'Thầy/cô ghim góp ý lên PDF; nhóm sửa và gửi lại phiên bản mới.',
        'Khi bài ổn, thầy/cô bấm Duyệt rồi tải PDF final - bài được đánh dấu hoàn tất.',
    ];

    return (
        <div className="mt-8 rounded-xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-xl border border-line bg-canvas-accent text-brand">
                <GraduationCap className="size-6" aria-hidden />
            </span>
            <p className="mt-4 text-base font-semibold text-ink">Chưa có hội nghị nào</p>
            <ol className="mx-auto mt-4 max-w-md space-y-2 text-left text-[13px] text-ink-muted">
                {steps.map((step, index) => (
                    <li key={step} className="flex gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-soft-ink">
                            {index + 1}
                        </span>
                        {step}
                    </li>
                ))}
            </ol>
            {!canCreate && (
                <p className="mt-6 text-sm text-ink-muted">
                    Bạn cần được giảng viên mời bằng email hoặc gửi link để tham gia hội nghị.
                </p>
            )}
        </div>
    );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, FileCheck2, FileClock, Files, GraduationCap, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { canCreateConference } from '@/lib/permissions';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import type { ConferenceSummary } from '../types/conference.type';
import { conferenceErrorMessage, formatDeadline } from '../utils/paper';
import { ConferenceHeader } from './ConferenceHeader';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';

export default function ConferenceListPage() {
    const user = useAuthStore((state) => state.user);
    const canCreate = canCreateConference(user);
    const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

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

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} className="mt-6" />

                {loading ? (
                    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((item) => (
                            <div key={item} className="h-44 animate-shimmer rounded-xl border border-line bg-canvas-accent" />
                        ))}
                    </div>
                ) : conferences.length === 0 ? (
                    <EmptyState onCreate={canCreate ? () => setIsCreating(true) : undefined} />
                ) : (
                    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {conferences.map((conference) => (
                            <ConferenceCard key={conference.id} conference={conference} />
                        ))}
                    </div>
                )}
            </main>

            {canCreate && isCreating && <ConferenceSettingsDialog onClose={() => setIsCreating(false)} />}
        </div>
    );
}

function ConferenceCard({ conference }: { conference: ConferenceSummary }) {
    const deadline = formatDeadline(conference.deadline);
    const isAdvisor = conference.currentUserRole === 'advisor';

    return (
        <Link
            href={`/conferences/${conference.id}`}
            className="group flex flex-col rounded-xl border border-line-strong bg-surface p-5 shadow-card transition-all hover:border-brand hover:shadow-pop"
        >
            <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-bold leading-snug text-ink group-hover:text-brand">
                    {conference.name}
                </h2>
                <span
                    className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        isAdvisor ? 'bg-accent-soft text-accent-soft-ink' : 'bg-surface-muted text-ink-muted'
                    )}
                >
                    {isAdvisor ? 'Bạn hướng dẫn' : 'Tác giả'}
                </span>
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
        </Link>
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

function EmptyState({ onCreate }: { onCreate?: () => void }) {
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
            {onCreate ? (
                <Button onClick={onCreate} className="mt-6">
                    <Plus className="size-4" aria-hidden />
                    Tạo hội nghị
                </Button>
            ) : (
                <p className="mt-6 text-sm text-ink-muted">
                    Bạn cần được giảng viên mời bằng email hoặc gửi link để tham gia hội nghị.
                </p>
            )}
        </div>
    );
}

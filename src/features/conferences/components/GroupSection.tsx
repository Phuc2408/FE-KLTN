'use client';

import { BellRing, ChevronRight, Link2, PencilLine, RefreshCw, Trash2, UserRoundPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import type { ConferenceGroup, Paper, PaperStatus } from '../types/conference.type';
import { PAPER_STATUS_META } from '../utils/paper';
import { PaperActionsMenu } from './PaperActionsMenu';
import { PaperTable } from './PaperTable';

/** Most pressing first: what waits for the advisor, then what waits for the group. */
const SUMMARY_ORDER: PaperStatus[] = ['submitted', 'changes_requested', 'approved', 'completed', 'draft'];

export function StatusSummary({ papers }: { papers: Paper[] }) {
    const counts = SUMMARY_ORDER
        .map((status) => ({ status, count: papers.filter((paper) => paper.status === status).length }))
        .filter(({ count }) => count > 0);

    if (counts.length === 0) {
        return <span className="text-xs text-ink-subtle">Chưa có bài</span>;
    }
    return (
        <span className="flex flex-wrap items-center gap-1">
            {counts.map(({ status, count }) => (
                <span key={status} className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', PAPER_STATUS_META[status].className)}>
                    {count} {PAPER_STATUS_META[status].label.toLowerCase()}
                </span>
            ))}
        </span>
    );
}

interface GroupSectionProps {
    canManage?: boolean;
    group: ConferenceGroup;
    /** The group's papers that pass the page's filters. */
    papers: Paper[];
    /** All of the group's papers, for the summary. */
    allPapers: Paper[];
    expanded: boolean;
    onToggle: () => void;
    onCopyLink: () => void;
    onAddMembers: () => void;
    onRename: () => void;
    onRemind: () => void;
    onRegenerateLink: () => void;
    onDelete: () => void;
    onRemoveMember: (email: string) => void;
    table: Omit<React.ComponentProps<typeof PaperTable>, 'papers' | 'isAdvisor'>;
}

/** One group on the advisor's page: a summary line that opens onto its members and papers. */
export function GroupSection({
    group,
    papers,
    allPapers,
    expanded,
    onToggle,
    onCopyLink,
    onAddMembers,
    onRename,
    onRemind,
    onRegenerateLink,
    onDelete,
    onRemoveMember,
    table,
    canManage = false,
}: GroupSectionProps) {
    const bodyId = `group-${group.id}`;

    return (
        <section className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xs transition-all duration-200 hover:border-brand/60 hover:shadow-card">
            <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 sm:flex-nowrap">
                <button
                    type="button"
                    onClick={onToggle}
                    aria-expanded={expanded}
                    aria-controls={bodyId}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-muted"
                >
                    <ChevronRight className={cn('size-4 shrink-0 text-ink-subtle transition-transform duration-200', expanded && 'rotate-90 text-brand')} aria-hidden />
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ink">{group.name}</span>
                        <span className="block text-xs text-ink-muted">
                            {group.memberEmails.length} thành viên · {allPapers.length} bài
                        </span>
                    </span>
                    <span className="ml-auto hidden pl-2 sm:block">
                        <StatusSummary papers={allPapers} />
                    </span>
                </button>

                {canManage && <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={onCopyLink} title="Sao chép link mời vào nhóm này" className="shadow-xs">
                        <Link2 className="size-3.5" aria-hidden />
                        Link nhóm
                    </Button>
                    <PaperActionsMenu
                        label={`Tuỳ chọn ${group.name}`}
                        actions={[
                            { label: 'Thêm thành viên', icon: UserRoundPlus, onSelect: onAddMembers },
                            { label: 'Đổi tên nhóm', icon: PencilLine, onSelect: onRename },
                            {
                                label: 'Nhắc nhóm',
                                icon: BellRing,
                                onSelect: onRemind,
                                disabledReason: group.memberEmails.length === 0 ? 'Nhóm chưa có thành viên.' : undefined,
                            },
                            { label: 'Tạo link nhóm mới', icon: RefreshCw, onSelect: onRegenerateLink },
                            {
                                label: 'Xoá nhóm',
                                icon: Trash2,
                                tone: 'danger',
                                onSelect: onDelete,
                                disabledReason: allPapers.length > 0 ? 'Gỡ các bài của nhóm trước khi xoá nhóm.' : undefined,
                            },
                        ]}
                    />
                </div>}
            </div>

            {expanded && (
                <div id={bodyId} className="border-t border-line bg-surface">
                    <div className="flex flex-wrap items-center gap-1.5 px-5 py-3">
                        {group.memberEmails.length === 0 ? (
                            <span className="text-xs text-ink-subtle">Chưa có thành viên. Gửi “Link nhóm” cho sinh viên.</span>
                        ) : (
                            group.memberEmails.map((email) => (
                                <span key={email} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-muted py-0.5 pl-2.5 pr-1 text-xs font-medium text-ink shadow-2xs">
                                    <span className="truncate">{email}</span>
                                    {canManage && <button
                                        type="button"
                                        onClick={() => onRemoveMember(email)}
                                        aria-label={`Bỏ ${email} khỏi ${group.name}`}
                                        title="Bỏ khỏi nhóm"
                                        className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink"
                                    >
                                        <X className="size-3" aria-hidden />
                                    </button>}
                                </span>
                            ))
                        )}
                    </div>

                    {papers.length > 0 ? (
                        <div className="border-t border-line">
                            <PaperTable papers={papers} isAdvisor {...table} />
                        </div>
                    ) : (
                        <p className="border-t border-line px-5 py-5 text-[13px] text-ink-muted">
                            {allPapers.length === 0 ? 'Nhóm chưa có bài nào.' : 'Không có bài nào của nhóm ở trạng thái này.'}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}

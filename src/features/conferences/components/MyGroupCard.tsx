'use client';

import { FilePlus2, LogOut, PencilLine, UserRoundPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { ConferenceGroup, Paper } from '../types/conference.type';
import { PaperActionsMenu } from './PaperActionsMenu';
import { PaperTable } from './PaperTable';
import { StatusSummary } from './GroupSection';

interface MyGroupCardProps {
    group: ConferenceGroup;
    papers: Paper[];
    selfEmail: string;
    onAddMembers: () => void;
    onRename: () => void;
    onLeave: () => void;
    onAddPaper: () => void;
    table: Omit<React.ComponentProps<typeof PaperTable>, 'papers' | 'isAdvisor'>;
}

/** A student's view of their group: who is in it and the papers they share. */
export function MyGroupCard({ group, papers, selfEmail, onAddMembers, onRename, onLeave, onAddPaper, table }: MyGroupCardProps) {
    return (
        <section className="rounded-xl border border-line-strong bg-surface shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4">
                <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Nhóm của bạn</p>
                    <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold text-ink">
                        <Users className="size-[18px] shrink-0 text-brand" aria-hidden />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{group.name}</span>
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {group.memberEmails.map((email) => (
                            <span key={email} className="max-w-full truncate rounded-full border border-line-strong bg-surface-muted px-2.5 py-0.5 text-xs text-ink">
                                {email}
                                {email === selfEmail && <span className="text-ink-subtle"> (bạn)</span>}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={onAddMembers}>
                        <UserRoundPlus className="size-3.5" aria-hidden />
                        Thêm thành viên
                    </Button>
                    <PaperActionsMenu
                        label={`Tuỳ chọn ${group.name}`}
                        actions={[
                            { label: 'Đổi tên nhóm', icon: PencilLine, onSelect: onRename },
                            { label: 'Rời nhóm', icon: LogOut, tone: 'danger', onSelect: onLeave },
                        ]}
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-ink">Bài của nhóm ({papers.length})</h3>
                    <StatusSummary papers={papers} />
                </div>
                <Button size="sm" onClick={onAddPaper}>
                    <FilePlus2 className="size-3.5" aria-hidden />
                    Thêm bài
                </Button>
            </div>

            {papers.length > 0 ? (
                <div className="border-t border-line">
                    <PaperTable papers={papers} isAdvisor={false} {...table} />
                </div>
            ) : (
                <p className="border-t border-line px-4 py-10 text-center text-[13px] text-ink-muted">
                    Nhóm chưa có bài nào. Bấm “Thêm bài” để tạo project từ template của hội nghị hoặc gắn project có sẵn.
                </p>
            )}
        </section>
    );
}

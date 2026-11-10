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
        <section className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line bg-surface px-6 py-5">
                <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                        Nhóm của bạn
                    </span>
                    <h2 className="mt-2 flex items-center gap-2.5 text-xl font-bold text-ink">
                        <Users className="size-5 shrink-0 text-brand" aria-hidden />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{group.name}</span>
                    </h2>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {group.memberEmails.map((email) => (
                            <span key={email} className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-medium text-ink shadow-2xs">
                                <span className="size-1.5 rounded-full bg-ink-subtle/50" aria-hidden />
                                <span className="truncate">{email}</span>
                                {email === selfEmail && <span className="text-[11px] font-semibold text-brand"> (bạn)</span>}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={onAddMembers} className="shadow-xs">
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

            <div className="flex flex-wrap items-center justify-between gap-3 bg-surface px-6 py-4">
                <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-sm font-bold text-ink">Bài của nhóm ({papers.length})</h3>
                    <StatusSummary papers={papers} />
                </div>
                <Button size="sm" onClick={onAddPaper} className="shadow-xs">
                    <FilePlus2 className="size-3.5" aria-hidden />
                    Thêm bài
                </Button>
            </div>

            {papers.length > 0 ? (
                <div className="border-t border-line">
                    <PaperTable papers={papers} isAdvisor={false} {...table} />
                </div>
            ) : (
                <div className="border-t border-line px-6 py-12 text-center">
                    <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-line bg-surface-muted text-ink-subtle">
                        <FilePlus2 className="size-6 text-brand" aria-hidden />
                    </div>
                    <p className="mt-3 text-sm font-medium text-ink">Chưa có bài nào trong nhóm</p>
                    <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-muted">
                        Nhóm chưa có bài nào. Bấm “Thêm bài” để tạo project từ template của hội nghị hoặc gắn project có sẵn.
                    </p>
                    <Button size="sm" onClick={onAddPaper} className="mt-4 shadow-xs">
                        <FilePlus2 className="size-3.5" aria-hidden />
                        Thêm bài ngay
                    </Button>
                </div>
            )}
        </section>
    );
}

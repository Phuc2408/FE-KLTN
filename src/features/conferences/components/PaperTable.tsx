'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, MessageSquareText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import type { Paper } from '../types/conference.type';
import { latestVersion, openCommentCount } from '../utils/paper';
import { PaperActionsMenu, type PaperAction } from './PaperActionsMenu';
import { PaperStatusBadge } from './PaperStatusBadge';

interface PaperTableProps {
    papers: Paper[];
    isAdvisor: boolean;
    actionsFor: (paper: Paper) => PaperAction[];
    downloadingId: string | null;
    onDownload: (paper: Paper) => void;
}

/**
 * A group's papers. Only each paper's latest version is shown; earlier ones
 * are on its review page.
 */
export function PaperTable({ papers, isAdvisor, actionsFor, downloadingId, onDownload }: PaperTableProps) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] lg:min-w-[680px]">
                <thead className="border-b border-line text-[11.5px] uppercase tracking-wide text-ink-subtle">
                    <tr>
                        <th className="px-4 py-2.5 font-semibold">Bài</th>
                        <th className="hidden px-4 py-2.5 font-semibold md:table-cell">Trạng thái</th>
                        <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Bản mới nhất</th>
                        <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Góp ý mở</th>
                        <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Cập nhật</th>
                        <th className="hidden px-4 py-2.5 md:table-cell">
                            <span className="sr-only">Thao tác</span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {papers.map((paper) => (
                        <PaperRow
                            key={paper.id}
                            paper={paper}
                            isAdvisor={isAdvisor}
                            actions={actionsFor(paper)}
                            downloading={downloadingId === paper.id}
                            onDownload={() => onDownload(paper)}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function PaperRow({
    paper,
    isAdvisor,
    actions: menuActions,
    downloading,
    onDownload,
}: {
    paper: Paper;
    isAdvisor: boolean;
    actions: PaperAction[];
    downloading: boolean;
    onDownload: () => void;
}) {
    const router = useRouter();
    const latest = latestVersion(paper);
    const openComments = openCommentCount(paper);
    const reviewHref = `/conferences/${paper.conferenceId}/papers/${paper.id}`;
    // The group writes in the editor; the advisor, who has no access to the
    // group's project, reviews instead.
    const openHref = isAdvisor ? reviewHref : `/editor/${paper.projectId}`;

    const openRow = (event: React.MouseEvent) => {
        // Buttons, links and the menu inside the row do their own thing, and
        // selecting text is not a click.
        if ((event.target as Element).closest('a, button, [role="menu"]') || window.getSelection()?.toString()) {
            return;
        }
        if (event.metaKey || event.ctrlKey) {
            window.open(openHref, '_blank', 'noopener');
        } else {
            router.push(openHref);
        }
    };

    // Below md the columns collapse: status and actions move under the title.
    const actions = (
        <>
            {(paper.status === 'approved' || paper.status === 'completed') && (
                <Button
                    size="sm"
                    variant={paper.status === 'completed' ? 'secondary' : 'primary'}
                    className="whitespace-nowrap"
                    onClick={onDownload}
                    loading={downloading}
                >
                    {!downloading && <Download className="size-3.5" aria-hidden />}
                    Tải final
                </Button>
            )}
            {latest && (
                <Link
                    href={reviewHref}
                    className={cn(
                        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded px-3 text-[13px] font-medium transition-opacity',
                        isAdvisor && paper.status === 'submitted'
                            ? 'bg-brand text-brand-ink hover:opacity-90'
                            : 'border border-line-strong bg-surface text-ink hover:border-brand hover:bg-canvas-accent'
                    )}
                >
                    <MessageSquareText className="size-3.5" aria-hidden />
                    {isAdvisor && paper.status === 'submitted' ? 'Duyệt bài' : 'Xem góp ý'}
                </Link>
            )}
            {menuActions.length > 0 && <PaperActionsMenu label={`Tuỳ chọn ${paper.title}`} actions={menuActions} />}
        </>
    );

    return (
        <tr
            onClick={openRow}
            title={isAdvisor ? 'Mở trang duyệt bài' : 'Mở editor'}
            className="group cursor-pointer align-top transition-colors hover:bg-surface-muted/60"
        >
            {/* The bar marks the row as one target, like the dashboard's project rows. */}
            <td className="px-4 py-3 group-hover:shadow-[inset_3px_0_0_var(--brand)]">
                <Link href={openHref} className="font-semibold text-ink [overflow-wrap:anywhere] group-hover:text-brand">
                    {paper.title}
                </Link>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
                    <PaperStatusBadge status={paper.status} />
                </div>
                <p className="mt-1 text-[11.5px] text-ink-subtle lg:hidden">
                    {latest ? `v${latest.number}` : 'Chưa gửi bản nào'}
                    {openComments > 0 && ` · ${openComments} góp ý mở`} · {formatRelativeTime(paper.updatedAt)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 md:hidden">{actions}</div>
            </td>
            <td className="hidden px-4 py-3 md:table-cell">
                <PaperStatusBadge status={paper.status} />
            </td>
            <td className="hidden px-4 py-3 tabular-nums text-ink-muted lg:table-cell">
                {latest ? `v${latest.number}` : '—'}
            </td>
            <td className="hidden px-4 py-3 lg:table-cell">
                {openComments > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-danger-ink">
                        <MessageSquareText className="size-3.5" aria-hidden />
                        {openComments}
                    </span>
                ) : (
                    <span className="text-ink-subtle">0</span>
                )}
            </td>
            <td className="hidden px-4 py-3 text-ink-muted lg:table-cell">{formatRelativeTime(paper.updatedAt)}</td>
            <td className="hidden px-4 py-3 md:table-cell">
                <div className="flex flex-wrap items-center justify-end gap-1.5">{actions}</div>
            </td>
        </tr>
    );
}

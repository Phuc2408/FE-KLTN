'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, FileText, MessageSquareText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import type { Paper } from '../types/conference.type';
import { latestVersion, openCommentCount } from '../utils/paper';
import { PaperActionsMenu, type PaperAction } from './PaperActionsMenu';
import { PaperStatusBadge } from './PaperStatusBadge';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { useT } from '@/lib/i18n';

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
    const { t } = useT();
    return (
        // Columns follow the table's own width, not the screen's: the admin sidebar and the
        // invite panel can each be open or folded, so the same screen leaves very different room.
        // From 28rem a row is one line of title, status and actions (icon-only buttons below 42rem);
        // the version, comments and update time get columns from 56rem and are left out before.
        <div className="@container overflow-x-auto">
            <table className="w-full text-left text-[13px]">
                <thead className="border-b border-chrome-line bg-band text-[11px] font-semibold uppercase tracking-wider text-chrome-ink">
                    {/* The other columns shrink to their content, so the title takes the rest of the row. */}
                    <tr className="whitespace-nowrap">
                        <th className="px-4 py-3">{t("Paper")}</th>
                        <th className="hidden w-px px-3 py-3 @md:table-cell">{t("Status")}</th>
                        <th className="hidden w-px px-3 py-3 text-center @4xl:table-cell">{t("Latest")}</th>
                        <th className="hidden w-px px-3 py-3 text-center @4xl:table-cell" title={t("Open comments on the latest version")}>{t("Comments")}</th>
                        <th className="hidden w-px px-3 py-3 @4xl:table-cell">{t("Updated")}</th>
                        <th className="hidden w-px px-3 py-3 text-right @md:table-cell">
                            <span className="sr-only">{t("Actions")}</span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line/80 bg-surface">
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
    const { t, locale } = useT();
    const router = useRouter();
    const { basePath } = useConferenceWorkspace();
    const latest = latestVersion(paper);
    const openComments = openCommentCount(paper);
    const reviewHref = `${basePath}/${paper.conferenceId}/papers/${paper.id}`;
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

    // Only on a phone-narrow table do status and actions move under the title.
    const actions = (
        <>
            {(paper.status === 'approved' || paper.status === 'completed') && (
                <Button
                    size="sm"
                    variant={paper.status === 'completed' ? 'secondary' : 'primary'}
                    className="whitespace-nowrap shadow-xs"
                    onClick={onDownload}
                    loading={downloading}
                >
                    {!downloading && <Download className="size-3.5" aria-hidden />}
                    <span className="@md:@max-2xl:sr-only">{t("Download final")}</span>
                </Button>
            )}
            {latest && (
                <Link
                    href={reviewHref}
                    title={isAdvisor && paper.status === 'submitted' ? t("Review") : t("Comments")}
                    className={cn(
                        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-all shadow-xs @md:@max-2xl:px-2.5',
                        isAdvisor && paper.status === 'submitted'
                            ? 'bg-brand text-brand-ink hover:opacity-95 ring-2 ring-brand-ring/20'
                            : 'border border-line-strong bg-surface text-ink hover:border-brand hover:bg-canvas-accent'
                    )}
                >
                    <MessageSquareText className="size-3.5" aria-hidden />
                    <span className="@md:@max-2xl:sr-only">{isAdvisor && paper.status === 'submitted' ? t("Review") : t("Comments")}</span>
                </Link>
            )}
            {menuActions.length > 0 && <PaperActionsMenu label={t("Options for {title}", { title: paper.title })} actions={menuActions} />}
        </>
    );

    return (
        <tr
            onClick={openRow}
            title={isAdvisor ? t("Open the review page") : t("Open the editor")}
            className="group cursor-pointer align-middle transition-colors hover:bg-row-highlight"
        >
            {/* The bar marks the row as one target, like the dashboard's project rows. */}
            {/* w-full with max-w-0 gives the title the rest of the row without letting it widen the table,
                so a long title ends in an ellipsis on one line; the tooltip shows it whole. */}
            <td className="w-full max-w-0 px-4 py-3.5 group-hover:shadow-[inset_3px_0_0_var(--brand)]">
                <div className="flex items-start gap-2.5">
                    <FileText className="mt-0.5 size-4 shrink-0 text-ink-subtle group-hover:text-brand transition-colors" aria-hidden />
                    <div className="min-w-0 flex-1">
                        <Link href={openHref} title={paper.title} className="block truncate font-semibold text-ink group-hover:text-brand transition-colors">
                            {paper.title}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 @md:hidden">
                            <PaperStatusBadge status={paper.status} />
                        </div>
                        <p className="mt-1 text-[11.5px] text-ink-subtle @md:hidden">
                            {latest ? `v${latest.number}` : t("Nothing submitted yet")}
                            {openComments > 0 && ` · ${openComments === 1 ? t("1 open comment") : t("{count} open comments", { count: openComments })}`} · {formatRelativeTime(paper.updatedAt, locale)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 @md:hidden">{actions}</div>
                    </div>
                </div>
            </td>
            <td className="hidden whitespace-nowrap px-3 py-3.5 @md:table-cell">
                <PaperStatusBadge status={paper.status} />
            </td>
            <td className="hidden px-3 py-3.5 text-center tabular-nums text-ink-muted @4xl:table-cell">
                {latest ? (
                    <span className="inline-flex items-center rounded-md border border-line bg-surface-muted px-2 py-0.5 font-mono text-[11.5px] font-medium text-ink">
                        v{latest.number}
                    </span>
                ) : (
                    <span className="text-ink-subtle">—</span>
                )}
            </td>
            <td className="hidden px-3 py-3.5 text-center @4xl:table-cell">
                {openComments > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft/70 px-2 py-0.5 text-xs font-semibold text-danger-ink">
                        <MessageSquareText className="size-3" aria-hidden />
                        {openComments}
                    </span>
                ) : (
                    <span className="text-xs text-ink-subtle">0</span>
                )}
            </td>
            <td className="hidden whitespace-nowrap px-3 py-3.5 text-xs text-ink-muted @4xl:table-cell">{formatRelativeTime(paper.updatedAt, locale)}</td>
            <td className="hidden px-3 py-3.5 @md:table-cell">
                <div className="flex flex-nowrap items-center justify-end gap-1.5">{actions}</div>
            </td>
        </tr>
    );
}

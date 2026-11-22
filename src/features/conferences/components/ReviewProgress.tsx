import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Conference, Paper } from '../types/conference.type';
import { latestVersion } from '../utils/paper';
import { msg, useT } from '@/lib/i18n';

const DECISION_LABEL = {
    approved: msg("Approved"),
    changes_requested: msg("Changes requested"),
} as const;

/**
 * One line with the latest version's approvals; the lecturers' votes open
 * below it, so a long reviewer list does not push the comments down.
 */
export function ReviewProgress({ conference, paper }: { conference: Conference; paper: Paper }) {
    const { t } = useT();
    const version = latestVersion(paper);
    if (!version) return null;
    const votes = new Map(paper.reviews.filter(review => review.versionId === version.id && review.currentlyAssigned)
        .map(review => [review.reviewer.email.toLowerCase(), review]));
    const total = conference.reviewers.length;
    const count = conference.reviewers.filter(reviewer => votes.get(reviewer.email.toLowerCase())?.decision === 'approved').length;

    if (!total) {
        return <p className="border-b border-line px-4 py-2 text-xs text-warn-ink">{t("No lecturers are assigned yet.")}</p>;
    }

    return (
        <details className="group border-b border-line text-xs">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-3.5 shrink-0 text-ink-subtle transition-transform group-open:rotate-90" aria-hidden />
                <span className="font-semibold text-ink">{t("Review of v{number}", { number: version.number })}</span>
                <span className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${(count / total) * 100}%` }} />
                </span>
                <span className="shrink-0 tabular-nums text-ink-muted">{t("{count}/{total} approved", { count, total })}</span>
            </summary>
            <ul className="space-y-1 px-4 pb-2.5 pl-9 text-ink-muted">
                {conference.reviewers.map(reviewer => {
                    const decision = votes.get(reviewer.email.toLowerCase())?.decision;
                    return (
                        <li key={reviewer.email} className="flex justify-between gap-2">
                            <span className="truncate" title={reviewer.email}>{reviewer.name || reviewer.email}</span>
                            <span className={cn('shrink-0', decision === 'approved' && 'text-brand', decision === 'changes_requested' && 'text-warn-ink')}>
                                {decision ? t(DECISION_LABEL[decision]) : t("Pending")}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </details>
    );
}

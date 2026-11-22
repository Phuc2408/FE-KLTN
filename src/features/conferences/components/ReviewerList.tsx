import { cn } from '@/lib/cn';
import type { ConferencePerson } from '../types/conference.type';
import { useT } from '@/lib/i18n';

/** Up to `max` reviewers on one line, then “+N”; the tooltip lists everyone. */
export function ReviewerList({
    reviewers,
    max = 3,
    className,
}: {
    reviewers: Pick<ConferencePerson, 'name' | 'email'>[];
    max?: number;
    className?: string;
}) {
    const { t } = useT();
    if (reviewers.length === 0) {
        return <span className={cn('text-ink-subtle', className)}>{t("Not assigned")}</span>;
    }

    const names = reviewers.map((reviewer) => reviewer.name || reviewer.email);
    const hidden = names.length - Math.min(names.length, max);

    return (
        <span title={names.join(', ')} className={cn('flex min-w-0 items-center gap-1.5', className)}>
            <span className="truncate font-medium text-ink">{names.slice(0, max).join(', ')}</span>
            {hidden > 0 && (
                <span
                    aria-label={t("and {hidden} more", { hidden })}
                    className="shrink-0 rounded-full border border-line bg-surface-muted px-1.5 py-px text-[11px] font-semibold text-ink-muted"
                >
                    +{hidden}
                </span>
            )}
        </span>
    );
}

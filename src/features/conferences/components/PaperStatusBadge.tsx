import { cn } from '@/lib/cn';
import type { PaperStatus } from '../types/conference.type';
import { PAPER_STATUS_META } from '../utils/paper';
import { useT } from '@/lib/i18n';

const STATUS_DOT_CLASS: Record<PaperStatus, string> = {
    draft: 'bg-ink-muted/60',
    submitted: 'bg-accent animate-pulse',
    changes_requested: 'bg-warn',
    approved: 'bg-emerald-600',
    completed: 'bg-brand',
};

export function PaperStatusBadge({ status, className }: { status: PaperStatus; className?: string }) {
    const { t } = useT();
    const meta = PAPER_STATUS_META[status];
    const dotClass = STATUS_DOT_CLASS[status] ?? 'bg-ink-muted';

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold transition-all',
                meta.className,
                className
            )}
        >
            <span className={cn('size-1.5 shrink-0 rounded-full', dotClass)} aria-hidden />
            {t(meta.label)}
        </span>
    );
}

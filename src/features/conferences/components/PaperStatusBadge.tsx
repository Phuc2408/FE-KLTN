import { cn } from '@/lib/cn';
import type { PaperStatus } from '../types/conference.type';
import { PAPER_STATUS_META } from '../utils/paper';

export function PaperStatusBadge({ status, className }: { status: PaperStatus; className?: string }) {
    const meta = PAPER_STATUS_META[status];

    return (
        <span
            className={cn(
                'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold',
                meta.className,
                className
            )}
        >
            {meta.label}
        </span>
    );
}

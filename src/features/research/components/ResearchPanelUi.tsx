import { FlaskConical, Loader2, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { AnalysisStatus, ComplianceStatus, FindingSeverity } from '../types/research.type';
import { msg, useT } from '@/lib/i18n';

export const severityMeta: Record<
    FindingSeverity,
    { label: string; className: string; dot: string }
> = {
    info: {
        label: msg("Suggestion"),
        className: 'bg-accent-soft text-accent-soft-ink',
        dot: 'bg-accent',
    },
    warning: {
        label: msg("Check"),
        className: 'bg-warn-soft text-warn-ink',
        dot: 'bg-warn',
    },
    critical: {
        label: msg("Critical"),
        className: 'bg-danger-soft text-danger-ink',
        dot: 'bg-[var(--danger)]',
    },
};

export const complianceMeta: Record<ComplianceStatus, { label: string; className: string }> = {
    pass: { label: msg("Pass"), className: 'bg-brand-soft text-brand-soft-ink' },
    warning: { label: msg("Check"), className: 'bg-warn-soft text-warn-ink' },
    fail: { label: msg("Fail"), className: 'bg-danger-soft text-danger-ink' },
};

export function MockNotice({ children }: { children?: React.ReactNode }) {
    const { t } = useT();
    return (
        <div className="flex items-start gap-2 border-b border-warn-line bg-warn-soft px-3 py-2 text-[11px] leading-relaxed text-warn-ink">
            <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
                {children ?? t("Mock mode: results are generated locally to simulate the flow, not scientific conclusions.")}
            </span>
        </div>
    );
}

export function PanelHeader({
    title,
    description,
    action,
}: {
    title: string;
    description: string;
    action?: React.ReactNode;
}) {
    // Shared panels translate what they are given, so callers can pass message constants as they are.
    const { t } = useT();
    return (
        <div className="flex shrink-0 items-start gap-3 border-b border-line px-4 py-3">
            <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-ink">{t(title)}</h2>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-muted">{t(description)}</p>
            </div>
            {action}
        </div>
    );
}

export function RunButton({
    status,
    onClick,
    children,
    disabled,
    icon: Icon,
}: {
    status: AnalysisStatus;
    onClick: () => void;
    children: React.ReactNode;
    disabled?: boolean;
    icon?: LucideIcon;
}) {
    const { t } = useT();
    const isRunning = status === 'running';
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled || isRunning}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded bg-brand px-3 text-[11.5px] font-semibold text-brand-ink transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
        >
            {isRunning ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : Icon ? (
                <Icon className="size-3.5" aria-hidden />
            ) : null}
            {isRunning ? t("Running…") : children}
        </button>
    );
}

export function ErrorBanner({ message }: { message: string | null }) {
    const { t } = useT();
    if (!message) {
        return null;
    }
    return (
        <div className="m-3 rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-[12px] text-danger-ink">
            {t(message)}
        </div>
    );
}

export function EmptyPanel({
    icon: Icon,
    title,
    description,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
}) {
    const { t } = useT();
    return (
        <div className="flex flex-col items-center px-8 py-14 text-center">
            <span className="grid size-14 place-items-center rounded-xl border border-line bg-canvas-accent text-ink-subtle">
                <Icon className="size-6" aria-hidden />
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">{t(title)}</p>
            <p className="mt-1.5 max-w-[280px] text-[12.5px] leading-relaxed text-ink-muted">
                {t(description)}
            </p>
        </div>
    );
}

export function SeverityBadge({ severity }: { severity: FindingSeverity }) {
    const { t } = useT();
    const meta = severityMeta[severity];
    return (
        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold', meta.className)}>
            {t(meta.label)}
        </span>
    );
}

export function MetricCard({
    label,
    value,
    tone = 'default',
}: {
    label: string;
    value: string | number;
    tone?: 'default' | 'good' | 'warning' | 'danger';
}) {
    const toneClass = {
        default: 'text-ink',
        good: 'text-brand',
        warning: 'text-warn-ink',
        danger: 'text-danger-ink',
    }[tone];
    const { t } = useT();

    return (
        <div className="rounded-xl border border-line bg-surface p-3 shadow-soft">
            <p className={cn('text-xl font-semibold tabular-nums', toneClass)}>{value}</p>
            <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-ink-subtle">{t(label)}</p>
        </div>
    );
}

'use client';

import { memo, useState } from 'react';
import { AlertCircle, AlertTriangle, ChevronDown, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { LatexLogEntry, LogSeverity, countBySeverity } from '../utils/parseLatexLog';
import { msg, useT } from '@/lib/i18n';
import { useCompileLogResize } from '../hooks/useCompileLogResize';

interface CompileLogPanelProps {
    entries: LatexLogEntry[];
    rawLog: string;
    onJumpToLine: (line: number) => void;
    onClose: () => void;
}

const SEVERITY_STYLE: Record<LogSeverity, { icon: typeof AlertCircle; className: string; label: string }> = {
    error: { icon: AlertCircle, className: 'text-danger', label: msg("Error") },
    warning: { icon: AlertTriangle, className: 'text-warn', label: msg("Warning") },
    info: { icon: Info, className: 'text-ink-subtle', label: msg("Info") },
};

/** Memoised: the log only changes on compile, not while typing. */
function CompileLogPanel({
    entries,
    rawLog,
    onJumpToLine,
    onClose,
}: CompileLogPanelProps) {
    const { t, rich } = useT();
    const [showRaw, setShowRaw] = useState(entries.length === 0);
    const { panelRef, height, maxHeight, minHeight, isResizing, collapsed, toggleCollapsed, resizeHandlers } = useCompileLogResize();
    const counts = countBySeverity(entries);

    return (
        <section
            ref={panelRef}
            aria-label={t("Compile result")}
            style={{ height }}
            className="flex min-h-0 shrink-0 flex-col overflow-hidden bg-surface"
        >
            <div
                {...resizeHandlers}
                role="separator"
                aria-orientation="horizontal"
                aria-label={t("Resize the error panel: arrow keys adjust, Enter or double-click resets")}
                aria-valuemin={minHeight}
                aria-valuemax={maxHeight}
                aria-valuenow={height}
                tabIndex={0}
                title={t("Drag to resize · double-click to reset")}
                className={cn('group flex h-2 shrink-0 touch-none cursor-row-resize items-center justify-center border-y border-line outline-none hover:bg-brand/20 focus-visible:bg-brand/20', isResizing ? 'bg-brand/20' : 'bg-surface-muted')}
            >
                <span aria-hidden className="h-0.5 w-10 rounded-full bg-line-strong group-hover:bg-brand group-focus-visible:bg-brand" />
            </div>
            <header className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-3">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    <AlertCircle className="size-4 text-danger" aria-hidden />{t("Compile failed")}</span>

                <span className="flex items-center gap-2 text-[11px] text-ink-muted">
                    {counts.error > 0 && <Badge tone="error">{counts.error === 1 ? t("1 error") : t("{count} errors", { count: counts.error })}</Badge>}
                    {counts.warning > 0 && <Badge tone="warning">{counts.warning === 1 ? t("1 warning") : t("{count} warnings", { count: counts.warning })}</Badge>}
                    {counts.info > 0 && <Badge tone="info">{counts.info === 1 ? t("1 note") : t("{count} notes", { count: counts.info })}</Badge>}
                </span>

                <div className="ml-auto flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setShowRaw((value) => collapsed || !value);
                            if (collapsed) toggleCollapsed();
                        }}
                        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >{t("Raw log")}<ChevronDown
                            className={cn('size-3 transition-transform', showRaw && 'rotate-180')}
                            aria-hidden
                        />
                    </button>
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        aria-label={t(collapsed ? "Expand the error panel" : "Collapse the error panel")}
                        aria-expanded={!collapsed}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                        <ChevronDown className={cn('size-4 transition-transform', collapsed && 'rotate-180')} aria-hidden />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("Close the error panel")}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>
            </header>

            <div
                hidden={collapsed}
                role="region"
                aria-label={t("Compile log contents")}
                tabIndex={0}
                style={{ scrollbarGutter: 'stable', scrollbarColor: 'var(--ink-subtle) var(--surface-muted)' }}
                className="min-h-0 flex-1 overflow-x-auto overflow-y-scroll overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
            >
                {showRaw ? (
                    <pre className="min-w-full w-max whitespace-pre p-3 font-mono text-[11.5px] leading-relaxed text-ink-muted">
                        {rawLog}
                    </pre>
                ) : entries.length === 0 ? (
                    <p className="p-4 text-[13px] text-ink-muted">{rich("No specific errors could be read from the log. Open the <b>Raw log</b> for details.", { b: (chunk) => <strong>{chunk}</strong> })}</p>
                ) : (
                    <ul className="divide-y divide-line">
                        {entries.map((entry) => {
                            const { icon: Icon, className, label } = SEVERITY_STYLE[entry.severity];
                            const clickable = Boolean(entry.line);

                            return (
                                <li key={entry.id}>
                                    <button
                                        type="button"
                                        disabled={!clickable}
                                        onClick={() => entry.line && onJumpToLine(entry.line)}
                                        className={cn(
                                            'flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors',
                                            clickable
                                                ? 'cursor-pointer hover:bg-surface-muted'
                                                : 'cursor-default'
                                        )}
                                    >
                                        <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden />

                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[13px] font-medium text-ink">
                                                {t(entry.message)}
                                            </span>
                                            {entry.detail && (
                                                <span className="mt-0.5 block truncate font-mono text-[11.5px] text-ink-subtle">
                                                    {t(entry.detail)}
                                                </span>
                                            )}
                                        </span>

                                        <span className="shrink-0 font-mono text-[11px] text-ink-subtle">
                                            <span className="sr-only">{t(label)} </span>
                                            {entry.file && <span className="mr-2">{entry.file}</span>}
                                            {entry.line ? t("line {line}", { line: entry.line }) : '—'}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </section>
    );
}

export default memo(CompileLogPanel);

const Badge = ({ tone, children }: { tone: LogSeverity; children: React.ReactNode }) => (
    <span
        className={cn(
            'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
            tone === 'error' && 'bg-danger-soft text-danger-ink',
            tone === 'warning' && 'bg-warn-soft text-warn-ink',
            tone === 'info' && 'bg-surface-muted text-ink-muted'
        )}
    >
        {children}
    </span>
);

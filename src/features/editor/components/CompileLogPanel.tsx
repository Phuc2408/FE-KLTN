'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, ChevronDown, Copy, Info, Lightbulb, ScrollText, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { LatexLogEntry, LogSeverity, countBySeverity } from '../utils/parseLatexLog';
import type { LatexFix } from '../utils/latexQuickFix';
import { msg, useT } from '@/lib/i18n';
import { useCompileLogResize } from '../hooks/useCompileLogResize';

interface CompileLogPanelProps {
    entries: LatexLogEntry[];
    rawLog: string;
    /** Whether the entry points at a line of a file in the project. */
    canOpenEntry: (entry: LatexLogEntry) => boolean;
    onOpenEntry: (entry: LatexLogEntry) => void;
    /** Changes that would repair an entry, by entry id. */
    fixes: ReadonlyMap<number, LatexFix>;
    /** Returns false when the text changed and the fix no longer fits. */
    onApplyFix: (entry: LatexLogEntry) => boolean;
    onClose: () => void;
}

const SEVERITIES: LogSeverity[] = ['error', 'warning', 'info'];
const COPIED_MS = 2000;

const SEVERITY_STYLE: Record<LogSeverity, { icon: typeof AlertCircle; className: string; label: string }> = {
    error: { icon: AlertCircle, className: 'text-danger', label: msg("Error") },
    warning: { icon: AlertTriangle, className: 'text-warn', label: msg("Warning") },
    info: { icon: Info, className: 'text-ink-subtle', label: msg("Info") },
};

/** Memoised: the log only changes on compile, not while typing. */
function CompileLogPanel({
    entries,
    rawLog,
    canOpenEntry,
    onOpenEntry,
    fixes,
    onApplyFix,
    onClose,
}: CompileLogPanelProps) {
    const { t, rich } = useT();
    /** Null until the user picks a view: the raw log then shows only when nothing could be read from it. */
    const [rawChoice, setRawChoice] = useState<boolean | null>(null);
    const showRaw = rawChoice ?? entries.length === 0;
    const [filter, setFilter] = useState<LogSeverity | null>(null);
    const [focusedLogLine, setFocusedLogLine] = useState<number | null>(null);
    const [appliedIds, setAppliedIds] = useState<ReadonlySet<number>>(new Set());
    const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
    const { panelRef, height, maxHeight, minHeight, isResizing, collapsed, toggleCollapsed, resizeHandlers } = useCompileLogResize();
    const counts = countBySeverity(entries);
    const countLabels: Record<LogSeverity, string> = {
        error: counts.error === 1 ? t("1 error") : t("{count} errors", { count: counts.error }),
        warning: counts.warning === 1 ? t("1 warning") : t("{count} warnings", { count: counts.warning }),
        info: counts.info === 1 ? t("1 note") : t("{count} notes", { count: counts.info }),
    };
    // A new log may have nothing of the severity picked for the previous one.
    const activeFilter = filter && counts[filter] > 0 ? filter : null;
    // What stopped the compile comes first, however many warnings TeX printed before it.
    const shown = (activeFilter ? [activeFilter] : SEVERITIES)
        .flatMap((severity) => entries.filter((entry) => entry.severity === severity));
    const firstError = entries.find((entry) => entry.severity === 'error');

    useEffect(() => {
        if (copyState === 'idle') return;
        const timer = setTimeout(() => setCopyState('idle'), COPIED_MS);
        return () => clearTimeout(timer);
    }, [copyState]);

    const copyLog = async () => {
        try {
            await navigator.clipboard.writeText(rawLog);
            setCopyState('copied');
        } catch {
            setCopyState('failed');
        }
    };

    const showView = (raw: boolean, logLine: number | null = null) => {
        setRawChoice(raw);
        setFocusedLogLine(logLine);
        if (collapsed) toggleCollapsed();
    };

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

                <span role="group" aria-label={t("Filter by type")} className="flex items-center gap-1.5">
                    {SEVERITIES.filter((severity) => counts[severity] > 0).map((severity) => (
                        <button
                            key={severity}
                            type="button"
                            aria-pressed={activeFilter === severity}
                            onClick={() => {
                                setFilter(activeFilter === severity ? null : severity);
                                showView(false);
                            }}
                            className={cn(
                                'cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-current transition-opacity',
                                severity === 'error' && 'bg-danger-soft text-danger-ink',
                                severity === 'warning' && 'bg-warn-soft text-warn-ink',
                                severity === 'info' && 'bg-surface-muted text-ink-muted',
                                activeFilter === severity && 'ring-1',
                                activeFilter && activeFilter !== severity && 'opacity-60 hover:opacity-100'
                            )}
                        >
                            {countLabels[severity]}
                        </button>
                    ))}
                </span>

                <div className="ml-auto flex shrink-0 items-center gap-1">
                    {entries.length > 0 && (
                        <button
                            type="button"
                            aria-pressed={showRaw}
                            onClick={() => showView(collapsed || !showRaw, firstError?.logLine)}
                            className={cn('flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors hover:bg-surface-muted hover:text-ink', showRaw ? 'bg-surface-muted text-ink' : 'text-ink-muted')}
                        >
                            <ScrollText className="size-3.5" aria-hidden />{t("Raw log")}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void copyLog()}
                        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                        {copyState === 'copied' ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                        <span aria-live="polite">
                            {copyState === 'copied' ? t("Copied") : copyState === 'failed' ? t("Could not copy") : t("Copy log")}
                        </span>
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
                    <RawLog rawLog={rawLog} entries={entries} focusedLine={focusedLogLine} visible={!collapsed} />
                ) : entries.length === 0 ? (
                    <p className="p-4 text-[13px] text-ink-muted">{rich("No specific errors could be read from the log. Open the <b>Raw log</b> for details.", { b: (chunk) => <strong>{chunk}</strong> })}</p>
                ) : (
                    <ul className="divide-y divide-line">
                        {shown.map((entry) => {
                            const { icon: Icon, className, label } = SEVERITY_STYLE[entry.severity];
                            const canOpen = canOpenEntry(entry);
                            const fix = fixes.get(entry.id);

                            return (
                                <li key={entry.id} className="flex flex-wrap items-start">
                                    <button
                                        type="button"
                                        disabled={!canOpen}
                                        onClick={() => onOpenEntry(entry)}
                                        className={cn(
                                            'flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2.5 text-left transition-colors',
                                            canOpen ? 'cursor-pointer hover:bg-surface-muted' : 'cursor-default'
                                        )}
                                    >
                                        <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden />

                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[13px] font-medium text-ink [overflow-wrap:anywhere]">
                                                <span className="sr-only">{t(label)}: </span>{t(entry.message)}
                                            </span>
                                            {/* A fix that rewrites the line already quotes it. */}
                                            {entry.detail && !fix?.before && (
                                                <code className="mt-1 block whitespace-pre-wrap rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[11.5px] text-ink-muted [overflow-wrap:anywhere]">
                                                    {entry.detail}
                                                </code>
                                            )}
                                            {entry.hint && (
                                                <span className="mt-1 block text-[12px] text-ink-muted">{t(entry.hint)}</span>
                                            )}
                                        </span>

                                        <span className="max-w-[40%] shrink-0 truncate font-mono text-[11px] text-ink-subtle" title={entry.file}>
                                            {/* The folder of a system package says nothing to an author. */}
                                            {entry.file && (/^(?:\/|[A-Za-z]:)/.test(entry.file) ? entry.file.split('/').pop() : entry.file)}
                                            {entry.file && entry.line ? ' · ' : ''}
                                            {entry.line ? t("line {line}", { line: entry.line }) : ''}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => showView(true, entry.logLine)}
                                        aria-label={t("Show in the raw log")}
                                        title={t("Show in the raw log")}
                                        className="m-1.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                                    >
                                        <ScrollText className="size-3.5" aria-hidden />
                                    </button>
                                    {fix ? (
                                        <FixSuggestion
                                            fix={fix}
                                            onApply={() => {
                                                if (onApplyFix(entry)) setAppliedIds((ids) => new Set(ids).add(entry.id));
                                            }}
                                        />
                                    ) : appliedIds.has(entry.id) && (
                                        <p role="status" className="flex basis-full items-center gap-1.5 pb-2.5 pl-9 pr-3 text-[12px] text-ink-muted">
                                            <Check className="size-3.5 text-brand" aria-hidden />{t("Fix applied. Compile again to check.")}
                                        </p>
                                    )}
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

function FixSuggestion({ fix, onApply }: { fix: LatexFix; onApply: () => void }) {
    const { t } = useT();
    return (
        <div className="mb-2.5 ml-9 mr-3 flex min-w-0 basis-full items-center gap-3 rounded-md border border-brand-line bg-brand-soft/40 px-2.5 py-2">
            <Lightbulb className="size-4 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-ink">
                    {fix.before === null
                        ? t("Suggested fix: add at line {line}", { line: fix.line })
                        : t("Suggested fix for line {line}", { line: fix.line })}
                </p>
                <div className="mt-1 whitespace-pre-wrap font-mono text-[11.5px] [overflow-wrap:anywhere]">
                    {fix.before !== null && <del className="block text-danger-ink no-underline">- {fix.before}</del>}
                    <ins className="block text-brand-soft-ink no-underline">+ {fix.after}</ins>
                </div>
            </div>
            <button
                type="button"
                onClick={onApply}
                className="shrink-0 cursor-pointer rounded-md bg-brand px-3 py-1.5 text-[12px] font-semibold text-brand-ink transition-opacity hover:opacity-90"
            >
                {t("Apply")}
            </button>
        </div>
    );
}

/** The whole log, with the lines the entries came from marked and the focused one in view. */
const RawLog = memo(function RawLog({ rawLog, entries, focusedLine, visible }: {
    rawLog: string;
    entries: LatexLogEntry[];
    focusedLine: number | null;
    visible: boolean;
}) {
    const focusedRef = useRef<HTMLSpanElement>(null);
    const lines = useMemo(() => rawLog.split(/\r?\n/), [rawLog]);
    const severities = useMemo(() => new Map(entries.map((entry) => [entry.logLine, entry.severity])), [entries]);

    useEffect(() => {
        if (visible) focusedRef.current?.scrollIntoView({ block: 'center', inline: 'nearest' });
    }, [focusedLine, lines, visible]);

    return (
        <pre className="w-max min-w-full whitespace-pre py-2 font-mono text-[11.5px] leading-relaxed text-ink-muted">
            {lines.map((line, index) => {
                const severity = severities.get(index);
                return (
                    <span
                        key={index}
                        ref={index === focusedLine ? focusedRef : undefined}
                        className={cn(
                            'block px-3',
                            severity === 'error' && 'bg-danger-soft text-danger-ink',
                            severity === 'warning' && 'bg-warn-soft text-warn-ink',
                            index === focusedLine && 'font-semibold'
                        )}
                    >
                        {line || ' '}
                    </span>
                );
            })}
        </pre>
    );
});

'use client';

import { useEffect, useState } from 'react';
import { Check, ClipboardCheck, WandSparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import type { AcademicReview } from '../hooks/useAcademicReview';
import { ModuleState, ReviewerRole, ReviewResult } from '../types/research.type';
import AcademicReviewer from './AcademicReviewer';
import {
    EmptyPanel,
    ErrorBanner,
    MockNotice,
    PanelHeader,
    RunButton,
    SeverityBadge,
} from './ResearchPanelUi';

const decisionMeta = {
    ready: { label: 'Ready', className: 'bg-brand-soft text-brand-soft-ink' },
    'minor-revision': { label: 'Minor revision', className: 'bg-warn-soft text-warn-ink' },
    'major-revision': { label: 'Major revision', className: 'bg-danger-soft text-danger-ink' },
};

const reviewerTabs: Array<{ role: ReviewerRole; label: string }> = [
    { role: 'grammar', label: 'Grammar' },
    { role: 'academic-style', label: 'Academic' },
    { role: 'structure', label: 'Structure' },
];

/** The Academic tab's status line: the live reviewer has no score, only what it found. */
function academicStatus(academic: AcademicReview): string {
    const { state } = academic;
    if (state.status === 'running') return 'Reading…';
    if (state.status === 'error') return 'Error';
    if (state.status === 'idle') return 'Not run';
    const open = state.items.filter((item) => item.state === 'open').length;
    return open ? `${open} to review` : 'Done';
}

export default function ReviewPanel({
    state,
    academic,
    onRun,
    onJumpToLine,
    onApplyReplacement,
}: {
    state: ModuleState<ReviewResult>;
    academic: AcademicReview;
    onRun: () => void;
    onJumpToLine: (line: number) => void;
    onApplyReplacement: (original: string, replacement: string) => boolean;
}) {
    const [activeReviewer, setActiveReviewer] = useState<ReviewerRole>('academic-style');
    const [appliedId, setAppliedId] = useState<string | null>(null);

    useEffect(() => useAcademicMarksStore.subscribe((store, previous) => {
        if (store.picked && store.picked !== previous.picked) setActiveReviewer('academic-style');
    }), []);
    const result = state.result;
    const reviewer = result?.reviewers.find((item) => item.role === activeReviewer);
    const isAcademic = activeReviewer === 'academic-style';
    const isRunning = state.status === 'running' || academic.state.status === 'running';

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title="Paper Review"
                description="Three independent reviewers assess language, style and structure."
                action={
                    <RunButton status={isRunning ? 'running' : state.status} onClick={onRun} icon={WandSparkles}>
                        Review paper
                    </RunButton>
                }
            />

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                <div className="p-3 pb-0">
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Reviewer">
                        {reviewerTabs.map((tab, index) => {
                            const mock = result?.reviewers.find((item) => item.role === tab.role);
                            const live = tab.role === 'academic-style';
                            return (
                                <button
                                    key={tab.role}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeReviewer === tab.role}
                                    onClick={() => setActiveReviewer(tab.role)}
                                    className={cn(
                                        'cursor-pointer rounded-lg px-2 py-2 text-left transition-colors',
                                        activeReviewer === tab.role
                                            ? 'bg-brand-soft text-brand-soft-ink'
                                            : 'text-ink-muted hover:bg-surface-muted'
                                    )}
                                >
                                    <span className="block text-[10px] font-semibold uppercase tracking-wide opacity-70">
                                        Reviewer {index + 1}
                                    </span>
                                    <span className="mt-0.5 block truncate text-[11.5px] font-semibold">{tab.label}</span>
                                    <span className={cn('mt-1 block truncate', live ? 'text-[11px] font-medium' : 'text-base font-semibold tabular-nums')}>
                                        {live ? academicStatus(academic) : mock ? `${mock.score}/100` : '—'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {isAcademic ? (
                    <div className="p-3">
                        <AcademicReviewer review={academic} />
                    </div>
                ) : (
                    <>
                        <div className="mt-3">
                            <MockNotice />
                        </div>
                        <ErrorBanner message={state.error} />

                        {!result && state.status !== 'running' && !state.error && (
                            <EmptyPanel
                                icon={ClipboardCheck}
                                title="No review yet"
                                description="Run the review for three perspectives and an overall verdict on the open LaTeX file."
                            />
                        )}

                        {state.status === 'running' && !result && (
                            <div className="space-y-3 p-4" aria-label="Creating the review">
                                {[1, 2].map((item) => (
                                    <div key={item} className="h-24 animate-shimmer rounded-xl border border-line bg-surface" />
                                ))}
                            </div>
                        )}

                        {result && (
                            <div className="p-3">
                                <section className="rounded-xl border border-line bg-surface p-4 shadow-soft">
                                    <div className="flex items-start gap-4">
                                        <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-brand-soft">
                                            <span className="text-xl font-semibold tabular-nums text-brand">
                                                {result.overallScore}
                                            </span>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-sm font-semibold text-ink">Panel summary</h3>
                                                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', decisionMeta[result.decision].className)}>
                                                    {decisionMeta[result.decision].label}
                                                </span>
                                            </div>
                                            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                                                {result.summary}
                                            </p>
                                        </div>
                                    </div>
                                </section>

                                {reviewer && (
                                    <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                                        <div className="border-b border-line px-3.5 py-3">
                                            <h3 className="text-[13px] font-semibold text-ink">{reviewer.name}</h3>
                                            <p className="mt-0.5 text-[11px] text-ink-subtle">{reviewer.focus}</p>
                                            <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{reviewer.summary}</p>
                                        </div>

                                        <ul className="divide-y divide-line">
                                            {reviewer.findings.map((finding) => (
                                                <li key={finding.id} className="p-3.5">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-subtle">
                                                                {finding.category}
                                                            </p>
                                                            <h4 className="mt-0.5 text-[13px] font-semibold text-ink">
                                                                {finding.title}
                                                            </h4>
                                                        </div>
                                                        <SeverityBadge severity={finding.severity} />
                                                    </div>
                                                    <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                                                        {finding.detail}
                                                    </p>
                                                    <button
                                                        type="button"
                                                        onClick={() => onJumpToLine(finding.line)}
                                                        className="mt-2 block w-full cursor-pointer rounded-lg border-l-2 border-brand bg-surface-muted px-3 py-2 text-left"
                                                    >
                                                        <span className="line-clamp-3 text-[11.5px] leading-relaxed text-ink-muted">
                                                            {finding.excerpt}
                                                        </span>
                                                        <span className="mt-1 block font-mono text-[10px] text-brand">
                                                            line {finding.line} · click to open
                                                        </span>
                                                    </button>

                                                    {finding.suggestion && (
                                                        <div className="mt-2 rounded-lg border border-line bg-canvas-accent p-2.5">
                                                            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                                                                Suggestion
                                                            </p>
                                                            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                                                                {finding.suggestion}
                                                            </p>
                                                            {finding.replacement && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (onApplyReplacement(finding.excerpt, finding.replacement ?? '')) {
                                                                            setAppliedId(finding.id);
                                                                        }
                                                                    }}
                                                                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 py-1 text-[10.5px] font-medium text-ink hover:bg-surface-muted"
                                                                >
                                                                    {appliedId === finding.id ? (
                                                                        <Check className="size-3 text-brand" aria-hidden />
                                                                    ) : (
                                                                        <WandSparkles className="size-3" aria-hidden />
                                                                    )}
                                                                    {appliedId === finding.id ? 'Applied to the paper' : 'Apply the suggestion'}
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

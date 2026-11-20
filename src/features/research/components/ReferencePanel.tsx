import { BookCheck, CircleAlert, CircleCheck, CircleX, SearchCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ModuleState, ReferenceResult, ReferenceStatus } from '../types/research.type';
import {
    EmptyPanel,
    ErrorBanner,
    MetricCard,
    MockNotice,
    PanelHeader,
    RunButton,
} from './ResearchPanelUi';

const statusMeta: Record<ReferenceStatus, { label: string; className: string; icon: typeof CircleCheck }> = {
    verified: {
        label: 'Verified',
        className: 'bg-brand-soft text-brand-soft-ink',
        icon: CircleCheck,
    },
    mismatch: {
        label: 'Wrong or missing metadata',
        className: 'bg-warn-soft text-warn-ink',
        icon: CircleAlert,
    },
    'not-found': {
        label: 'Not found',
        className: 'bg-danger-soft text-danger-ink',
        icon: CircleX,
    },
};

export default function ReferencePanel({
    state,
    onRun,
    onJumpToLine,
}: {
    state: ModuleState<ReferenceResult>;
    onRun: () => void;
    onJumpToLine: (line: number) => void;
}) {
    const result = state.result;

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title="Reference Verification"
                description="Extracts citations and bibitems, and simulates verifying their metadata and DOI."
                action={
                    <RunButton status={state.status} onClick={onRun} icon={SearchCheck}>
                        Verify
                    </RunButton>
                }
            />
            <MockNotice>
                Verification is worked out locally for now; Crossref, OpenAlex and Semantic Scholar are not connected yet.
            </MockNotice>

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                <ErrorBanner message={state.error} />

                {!result && state.status !== 'running' && !state.error && (
                    <EmptyPanel
                        icon={BookCheck}
                        title="References not verified yet"
                        description="Reads the citations and bibitems in the open file, then shows the status of each reference."
                    />
                )}

                {state.status === 'running' && !result && (
                    <div className="space-y-3 p-4">
                        <div className="h-24 animate-shimmer rounded-xl border border-line bg-surface" />
                        <div className="h-40 animate-shimmer rounded-xl border border-line bg-surface" />
                    </div>
                )}

                {result && (
                    <div className="p-3">
                        <div className="grid grid-cols-4 gap-2">
                            <MetricCard label="Total" value={result.total} />
                            <MetricCard label="Correct" value={result.verified} tone="good" />
                            <MetricCard label="To fix" value={result.mismatch} tone="warning" />
                            <MetricCard label="Not found" value={result.notFound} tone="danger" />
                        </div>

                        {result.references.length === 0 ? (
                            <div className="mt-3 rounded-xl border border-line bg-surface p-6 text-center shadow-soft">
                                <BookCheck className="mx-auto size-6 text-ink-subtle" aria-hidden />
                                <p className="mt-2 text-[12.5px] font-medium text-ink">No inline citations found</p>
                                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                                    If the bibliography is in another `.bib` file, open that file or wait for the backend to analyse the whole project.
                                </p>
                            </div>
                        ) : (
                            <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                                <ul className="divide-y divide-line">
                                    {result.references.map((reference) => {
                                        const meta = statusMeta[reference.status];
                                        const Icon = meta.icon;
                                        return (
                                            <li key={reference.id} className="p-3.5">
                                                <div className="flex items-start gap-2.5">
                                                    <Icon
                                                        className={cn(
                                                            'mt-0.5 size-4 shrink-0',
                                                            reference.status === 'verified'
                                                                ? 'text-brand'
                                                                : reference.status === 'mismatch'
                                                                  ? 'text-warn'
                                                                  : 'text-danger-ink'
                                                        )}
                                                        aria-hidden
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] text-ink">
                                                                {reference.citationKey}
                                                            </code>
                                                            <span className={cn('rounded-full px-2 py-0.5 text-[9.5px] font-semibold', meta.className)}>
                                                                {meta.label}
                                                            </span>
                                                            <span className="ml-auto text-[10px] tabular-nums text-ink-subtle">
                                                                {reference.confidence}% confidence
                                                            </span>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => onJumpToLine(reference.line)}
                                                            className="mt-2 block w-full cursor-pointer text-left"
                                                        >
                                                            <span className="line-clamp-2 text-[12px] font-medium leading-relaxed text-ink">
                                                                {reference.title}
                                                            </span>
                                                            <span className="mt-1 block text-[10.5px] text-ink-muted">
                                                                {reference.authors}
                                                                {reference.year && ` · ${reference.year}`}
                                                                {reference.doi && ` · DOI ${reference.doi}`}
                                                            </span>
                                                            <span className="mt-1 block font-mono text-[9.5px] text-brand">line {reference.line}</span>
                                                        </button>

                                                        {reference.issues.length > 0 && (
                                                            <ul className="mt-2 space-y-1 rounded-lg bg-surface-muted p-2.5">
                                                                {reference.issues.map((issue) => (
                                                                    <li key={issue} className="flex gap-1.5 text-[10.5px] leading-relaxed text-ink-muted">
                                                                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warn" />
                                                                        {issue}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </div>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

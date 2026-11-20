import {
    BookCheck,
    ClipboardCheck,
    FileCheck2,
    Loader2,
    Play,
    Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { AiDetectionResult } from '@/features/ai/types/ai.type';
import { percentage } from '@/features/ai/utils/detection';
import { isMockEnabled } from '@/lib/mock/config';
import {
    GuidelineResult,
    ModuleState,
    ReferenceResult,
    ResearchModule,
    ReviewResult,
} from '../types/research.type';
import { MockNotice } from './ResearchPanelUi';

interface OverviewProps {
    filename: string;
    review: ModuleState<ReviewResult>;
    guideline: ModuleState<GuidelineResult>;
    references: ModuleState<ReferenceResult>;
    aiResult: AiDetectionResult | null;
    isAiScanning: boolean;
    aiError: string | null;
    guidelineReady: boolean;
    isRunningAll: boolean;
    isStale: boolean;
    onRunAll: () => void;
    onSelectModule: (module: ResearchModule) => void;
}

export default function ResearchOverview({
    filename,
    review,
    guideline,
    references,
    aiResult,
    isAiScanning,
    aiError,
    guidelineReady,
    isRunningAll,
    isStale,
    onRunAll,
    onSelectModule,
}: OverviewProps) {
    const modules = [
        {
            id: 'review' as const,
            title: '3 Paper Reviewers',
            detail: review.result ? `${review.result.overallScore}/100 · ${review.result.reviewers.reduce((sum, item) => sum + item.findings.length, 0)} comments` : 'Grammar · Academic · Structure',
            status: review.status,
            icon: ClipboardCheck,
        },
        {
            id: 'ai' as const,
            title: 'AI-generated Text',
            detail: aiError || (aiResult ? `${percentage(aiResult.estimation.pihat_clipped)} estimated AI · ${aiResult.n_flagged_units}/${aiResult.n_units} units highlighted` : 'Current file, selection or TXT/PDF'),
            status: isAiScanning ? 'running' as const : aiError ? 'error' as const : aiResult ? 'complete' as const : 'idle' as const,
            icon: Sparkles,
        },
        {
            id: 'guideline' as const,
            title: 'Guideline Compliance',
            detail: guideline.result ? `${guideline.result.complianceScore}% · ${guideline.result.venueName}` : guidelineReady ? 'Guideline PDF chosen' : 'Choose a guideline PDF',
            status: guideline.status,
            icon: FileCheck2,
        },
        {
            id: 'references' as const,
            title: 'References',
            detail: references.result ? `${references.result.verified}/${references.result.total} verified` : 'Citation · DOI · Metadata',
            status: references.status,
            icon: BookCheck,
        },
    ];
    const completed = modules.filter((module) => module.status === 'complete').length;

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <div className="border-b border-line bg-surface px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">Research Assistant</p>
                        <h2 className="mt-1 truncate text-base font-semibold text-ink">Analyse {filename || 'the current paper'}</h2>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                            Analyse the current file, or open a module to check one thing at a time.
                        </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-semibold text-brand-soft-ink">
                        {completed}/{modules.length} xong
                    </span>
                </div>

                <button
                    type="button"
                    onClick={onRunAll}
                    disabled={isRunningAll}
                    className="mt-4 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded bg-brand px-4 text-[12.5px] font-semibold text-brand-ink transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isRunningAll ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Play className="size-4" aria-hidden />}
                    {isRunningAll ? 'Running the pipeline…' : 'Analyse the whole paper'}
                </button>
                {!guidelineReady && (
                    <p className="mt-1.5 text-center text-[10.5px] text-ink-subtle">
                        The guideline check is skipped until you choose a PDF or a preset.
                    </p>
                )}
            </div>

            <MockNotice>{isMockEnabled()
                ? 'Mock mode: every result is simulated to try the interface.'
                : 'AI calls the detector through the API gateway. Review, Guideline and Reference are still simulated.'}</MockNotice>

            <div className="scrollbar-slim flex-1 overflow-y-auto p-3">
                {isStale && (
                    <div className="mb-3 rounded-lg border border-warn-line bg-warn-soft px-3 py-2 text-[11px] text-warn-ink">
                        The source changed after the last analysis. Run it again to update the results.
                    </div>
                )}

                <div className="space-y-2">
                    {modules.map((module, index) => {
                        const Icon = module.icon;
                        return (
                            <button
                                key={module.id}
                                type="button"
                                onClick={() => onSelectModule(module.id)}
                                className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left shadow-soft transition-all hover:border-brand/40 hover:bg-brand-soft/20"
                            >
                                <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-surface-muted text-ink-muted transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                                    <Icon className="size-5" aria-hidden />
                                    <span className="absolute -left-1 -top-1 grid size-4 place-items-center rounded-full border border-line bg-surface text-[8px] font-bold text-ink-subtle">
                                        {index + 1}
                                    </span>
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[12.5px] font-semibold text-ink">{module.title}</span>
                                    <span className="mt-0.5 block truncate text-[10.5px] text-ink-muted">{module.detail}</span>
                                </span>
                                <span
                                    className={cn(
                                        'size-2 shrink-0 rounded-full',
                                        module.status === 'complete'
                                            ? 'bg-brand'
                                            : module.status === 'running'
                                              ? 'animate-pulse bg-warn'
                                              : module.status === 'error'
                                                ? 'bg-[var(--danger)]'
                                                : 'bg-line-strong'
                                    )}
                                    title={module.status}
                                />
                            </button>
                        );
                    })}
                </div>

            </div>
        </div>
    );
}

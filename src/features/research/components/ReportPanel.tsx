import { Download, FileBarChart, Play, TriangleAlert } from 'lucide-react';
import { AiDetectionResult } from '@/features/ai/types/ai.type';
import {
    FindingSeverity,
    GuidelineResult,
    ModuleState,
    PlagiarismResult,
    ReferenceResult,
    ResearchReportSummary,
    ReviewResult,
} from '../types/research.type';
import {
    EmptyPanel,
    MetricCard,
    MockNotice,
    PanelHeader,
    RunButton,
    SeverityBadge,
} from './ResearchPanelUi';
import { msg, useT, type MessageValues } from '@/lib/i18n';

interface AggregatedIssue {
    id: string;
    module: string;
    title: string;
    detail: string;
    severity: FindingSeverity;
    line?: number;
}

interface ReportData {
    summary: ResearchReportSummary;
    issues: AggregatedIssue[];
    scores: Array<{ module: string; score: number }>;
}

const buildReport = (
    review: ReviewResult | null,
    ai: AiDetectionResult | null,
    plagiarism: PlagiarismResult | null,
    guideline: GuidelineResult | null,
    references: ReferenceResult | null,
    t: (text: string, values?: MessageValues) => string,
): ReportData => {
    const scores: Array<{ module: string; score: number }> = [];
    const issues: AggregatedIssue[] = [];

    if (review) {
        scores.push({ module: t("Paper Review"), score: review.overallScore });
        review.reviewers.forEach((reviewer) => {
            reviewer.findings.forEach((finding) => {
                if (finding.severity !== 'info') {
                    issues.push({
                        id: `review-${finding.id}`,
                        module: reviewer.name,
                        title: finding.title,
                        detail: finding.detail,
                        severity: finding.severity,
                        line: finding.line,
                    });
                }
            });
        });
    }

    if (ai) {
        ai.units
            .filter((unit) => unit.flagged)
            .slice(0, 6)
            .forEach((unit) => {
                issues.push({
                    id: `ai-${unit.idx}`,
                    module: t("AI Detection"),
                    title: t("Unit {number} highlighted by the HMM", { number: unit.idx + 1 }),
                    detail: ai.text.slice(unit.start, unit.end),
                    severity: 'warning',
                });
            });
    }

    if (plagiarism) {
        scores.push({ module: t("Plagiarism"), score: plagiarism.originalityScore });
        plagiarism.matches.forEach((match) => {
            issues.push({
                id: `plagiarism-${match.id}`,
                module: t("Plagiarism"),
                title: t("{similarity}% similar to a simulated source", { similarity: match.similarity }),
                detail: match.sourceTitle,
                severity: match.similarity >= 85 ? 'critical' : 'warning',
                line: match.line,
            });
        });
    }

    if (guideline) {
        scores.push({ module: t("Guideline"), score: guideline.complianceScore });
        guideline.rules
            .filter((rule) => rule.status !== 'pass')
            .forEach((rule) => {
                issues.push({
                    id: `guideline-${rule.id}`,
                    module: t("Guideline Compliance"),
                    title: rule.requirement,
                    detail: rule.evidence,
                    severity: rule.status === 'fail' ? 'critical' : 'warning',
                });
            });
    }

    if (references) {
        const referenceScore =
            references.total === 0
                ? 100
                : Math.round(
                      ((references.verified + references.mismatch * 0.45) / references.total) * 100
                  );
        scores.push({ module: t("References"), score: referenceScore });
        references.references
            .filter((reference) => reference.status !== 'verified')
            .forEach((reference) => {
                issues.push({
                    id: `reference-${reference.id}`,
                    module: t("Reference Verification"),
                    title: reference.citationKey,
                    detail: reference.issues.join(' ') || t("The reference could not be verified."),
                    severity: reference.status === 'not-found' ? 'critical' : 'warning',
                    line: reference.line,
                });
            });
    }

    const readinessScore = scores.length
        ? Math.round(scores.reduce((total, item) => total + item.score, 0) / scores.length)
        : 0;
    const criticalCount = issues.filter((issue) => issue.severity === 'critical').length;
    const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
    const readiness =
        readinessScore >= 85 && criticalCount === 0
            ? 'ready'
            : readinessScore >= 65 && criticalCount <= 2
              ? 'minor-revision'
              : 'major-revision';

    return {
        scores,
        issues: issues.sort((first, second) => {
            const rank = { critical: 0, warning: 1, info: 2 };
            return rank[first.severity] - rank[second.severity];
        }),
        summary: {
            readinessScore,
            readiness,
            completedModules: scores.length,
            totalModules: 5,
            criticalCount,
            warningCount,
        },
    };
};

const readinessLabel = {
    ready: msg("Ready to submit"),
    'minor-revision': msg("Minor revision"),
    'major-revision': msg("Major revision"),
};

export default function ReportPanel({
    review,
    aiResult,
    plagiarism,
    guideline,
    references,
    isRunningAll,
    onRunAll,
    onJumpToLine,
}: {
    review: ModuleState<ReviewResult>;
    aiResult: AiDetectionResult | null;
    plagiarism: ModuleState<PlagiarismResult>;
    guideline: ModuleState<GuidelineResult>;
    references: ModuleState<ReferenceResult>;
    isRunningAll: boolean;
    onRunAll: () => void;
    onJumpToLine: (line: number) => void;
}) {
    const { t } = useT();
    const data = buildReport(
        review.result,
        aiResult,
        plagiarism.result,
        guideline.result,
        references.result,
        t,
    );
    const hasData = data.summary.completedModules > 0;

    const exportMarkdown = () => {
        const lines = [
            `# ${t("Research Paper Review Report")}`,
            '',
            t("- Readiness: **{readiness}**", { readiness: t(readinessLabel[data.summary.readiness]) }),
            t("- Score: **{score}/100**", { score: data.summary.readinessScore }),
            t("- Modules completed: **{completedModules}/{totalModules}**", { completedModules: data.summary.completedModules, totalModules: data.summary.totalModules }),
            t("- Critical issues: **{criticalCount}**", { criticalCount: data.summary.criticalCount }),
            t("- Warnings: **{count}**", { count: data.summary.warningCount }),
            '',
            `## ${t("Module scores")}`,
            '',
            ...data.scores.map((score) => `- ${score.module}: ${score.score}/100`),
            '',
            `## ${t("Findings")}`,
            '',
            ...(data.issues.length
                ? data.issues.map(
                      (issue) =>
                          `- **[${issue.severity.toUpperCase()}] ${issue.module}: ${issue.title}**${issue.line ? ` (${t("line {line}", { line: issue.line })})` : ''}\n  ${issue.detail}`
                  )
                : [t("- No notable findings in the modules that ran.")]),
            '',
            t("> This report was made in mock mode and only tests the interface."),
        ];
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'research-paper-review-report.md';
        anchor.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title={t("Final Report")}
                description={t("Brings together the review, AI, plagiarism, guideline and reference checks.")}
                action={
                    hasData ? (
                        <button
                            type="button"
                            onClick={exportMarkdown}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[11px] font-medium text-ink hover:bg-surface-muted"
                        >
                            <Download className="size-3.5" aria-hidden />{t("Export")}</button>
                    ) : undefined
                }
            />
            <MockNotice />

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                {!hasData ? (
                    <div>
                        <EmptyPanel
                            icon={FileBarChart}
                            title={t("No report data yet")}
                            description={t("Run the modules one by one or the whole pipeline to build the summary report.")}
                        />
                        <div className="px-4 pb-6">
                            <RunButton
                                status={isRunningAll ? 'running' : 'idle'}
                                onClick={onRunAll}
                                icon={Play}
                            >{t("Analyse everything")}</RunButton>
                        </div>
                    </div>
                ) : (
                    <div className="p-3">
                        <section className="rounded-xl border border-line bg-surface p-4 shadow-soft">
                            <div className="flex items-start gap-4">
                                <div className="grid size-20 shrink-0 place-items-center rounded-xl bg-brand-soft">
                                    <div className="text-center">
                                        <span className="block text-2xl font-semibold tabular-nums text-brand">
                                            {data.summary.readinessScore}
                                        </span>
                                        <span className="text-[9px] font-semibold uppercase tracking-wide text-brand-soft-ink">/ 100</span>
                                    </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Readiness")}</p>
                                    <h3 className="mt-1 text-base font-semibold text-ink">
                                        {t(readinessLabel[data.summary.readiness])}
                                    </h3>
                                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">{t("Summarised {completedModules}/{totalModules} modules. Deal with critical findings before submitting.", { completedModules: data.summary.completedModules, totalModules: data.summary.totalModules })}</p>
                                </div>
                            </div>
                        </section>

                        <div className="mt-3 grid grid-cols-3 gap-2">
                            <MetricCard label={t("Module")} value={`${data.summary.completedModules}/5`} />
                            <MetricCard label={t("Critical")} value={data.summary.criticalCount} tone="danger" />
                            <MetricCard label={t("Warnings")} value={data.summary.warningCount} tone="warning" />
                        </div>

                        <section className="mt-3 rounded-xl border border-line bg-surface p-3.5 shadow-soft">
                            <h3 className="text-[12.5px] font-semibold text-ink">{t("Scores by module")}</h3>
                            <div className="mt-3 space-y-2.5">
                                {data.scores.map((score) => (
                                    <div key={score.module}>
                                        <div className="flex items-center justify-between text-[10.5px]">
                                            <span className="font-medium text-ink-muted">{score.module}</span>
                                            <span className="font-semibold tabular-nums text-ink">{score.score}</span>
                                        </div>
                                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                                            <div
                                                className="h-full rounded-full bg-brand transition-[width]"
                                                style={{ width: `${score.score}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                            <div className="flex items-center gap-2 border-b border-line px-3.5 py-3">
                                <TriangleAlert className="size-4 text-warn" aria-hidden />
                                <h3 className="text-[12.5px] font-semibold text-ink">{t("Issues to fix")}</h3>
                                <span className="ml-auto text-[10px] text-ink-subtle">{data.issues.length}</span>
                            </div>

                            {data.issues.length === 0 ? (
                                <p className="p-6 text-center text-[12px] text-ink-muted">{t("No notable findings.")}</p>
                            ) : (
                                <ul className="divide-y divide-line">
                                    {data.issues.map((issue) => (
                                        <li key={issue.id} className="p-3.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                                                    {issue.module}
                                                </p>
                                                <SeverityBadge severity={issue.severity} />
                                            </div>
                                            <button
                                                type="button"
                                                disabled={!issue.line}
                                                onClick={() => issue.line && onJumpToLine(issue.line)}
                                                className="mt-1 block w-full cursor-pointer text-left disabled:cursor-default"
                                            >
                                                <span className="text-[12px] font-semibold text-ink">{issue.title}</span>
                                                <span className="mt-1 block text-[11px] leading-relaxed text-ink-muted">{issue.detail}</span>
                                                {issue.line && (
                                                    <span className="mt-1 block font-mono text-[9.5px] text-brand">{t("open line {line}", { line: issue.line })}</span>
                                                )}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </div>
                )}
            </div>
        </div>
    );
}

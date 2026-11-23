'use client';

import { useRef } from 'react';
import { CheckCircle2, FileCheck2, FileUp, ShieldAlert, TriangleAlert, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { GuidelineInput, GuidelineResult, ModuleState } from '../types/research.type';
import {
    complianceMeta,
    EmptyPanel,
    ErrorBanner,
    MetricCard,
    MockNotice,
    PanelHeader,
    RunButton,
} from './ResearchPanelUi';
import { msg, useT } from '@/lib/i18n';

const decisionLabel = {
    eligible: msg("Eligible"),
    'needs-review': msg("Needs review"),
    'reject-risk': msg("Rejection risk"),
};

export default function GuidelinePanel({
    state,
    input,
    onInputChange,
    onRun,
}: {
    state: ModuleState<GuidelineResult>;
    input: GuidelineInput | null;
    onInputChange: (input: GuidelineInput) => void;
    onRun: (input: GuidelineInput) => void;
}) {
    const { t } = useT();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const result = state.result;

    const selectFile = (file?: File) => {
        if (!file) {
            return;
        }
        onInputChange({ name: file.name, size: file.size, type: file.type || 'application/pdf' });
    };

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title={t("Guideline Compliance")}
                description={t("Upload a guideline PDF and check the paper against simulated rules.")}
                action={
                    <RunButton
                        status={state.status}
                        onClick={() => input && onRun(input)}
                        disabled={!input}
                        icon={FileCheck2}
                    >{t("Check")}</RunButton>
                }
            />
            <MockNotice>{t("The app reads only the file’s metadata. The rules below are simulated; the PDF content is not extracted yet.")}</MockNotice>

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                <div className="p-3 pb-0">
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-3.5 py-3 text-left transition-colors hover:border-brand hover:bg-brand-soft/30"
                    >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                            <FileUp className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-semibold text-ink">
                                {input?.name ?? t("Choose a guideline PDF")}
                            </span>
                            <span className="mt-0.5 block text-[10.5px] text-ink-subtle">
                                {input ? t("{value} KB · click to change the file", { value: Math.max(1, Math.round(input.size / 1024)) }) : t("A PDF, within the backend’s future size limit")}
                            </span>
                        </span>
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={(event) => {
                            selectFile(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />

                    {!input && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            {['IEEE-author-guidelines.pdf', 'ACM-submission-guide.pdf', 'Springer-journal-rules.pdf'].map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => onInputChange({ name, size: 245_000, type: 'application/pdf' })}
                                    className="cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[10px] text-ink-muted hover:bg-surface-muted"
                                >{t("Use {value}", { value: name.split('-')[0] })}</button>
                            ))}
                        </div>
                    )}
                </div>

                <ErrorBanner message={state.error} />

                {!result && state.status !== 'running' && !state.error && (
                    <EmptyPanel
                        icon={ShieldAlert}
                        title={t("The guideline is not checked yet")}
                        description={t("Choose a PDF or a simulated preset, then check the template, sections, references and anonymity.")}
                    />
                )}

                {state.status === 'running' && !result && (
                    <div className="space-y-3 p-3">
                        <div className="h-20 animate-shimmer rounded-xl border border-line bg-surface" />
                        <div className="h-44 animate-shimmer rounded-xl border border-line bg-surface" />
                    </div>
                )}

                {result && (
                    <div className="p-3">
                        <div className="grid grid-cols-2 gap-2">
                            <MetricCard
                                label={t("Compliance")}
                                value={`${result.complianceScore}%`}
                                tone={result.complianceScore >= 80 ? 'good' : result.complianceScore >= 60 ? 'warning' : 'danger'}
                            />
                            <MetricCard
                                label={t("Decision")}
                                value={t(decisionLabel[result.decision])}
                                tone={result.decision === 'eligible' ? 'good' : result.decision === 'needs-review' ? 'warning' : 'danger'}
                            />
                        </div>

                        <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                            <div className="border-b border-line px-3.5 py-3">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Detected venue")}</p>
                                <h3 className="mt-0.5 text-[13px] font-semibold capitalize text-ink">{result.venueName}</h3>
                                <p className="mt-0.5 truncate text-[10.5px] text-ink-muted">{result.guidelineName}</p>
                            </div>

                            <ul className="divide-y divide-line">
                                {result.rules.map((rule) => {
                                    const Icon = rule.status === 'pass' ? CheckCircle2 : rule.status === 'warning' ? TriangleAlert : XCircle;
                                    return (
                                        <li key={rule.id} className="p-3.5">
                                            <div className="flex items-start gap-2.5">
                                                <Icon
                                                    className={cn(
                                                        'mt-0.5 size-4 shrink-0',
                                                        rule.status === 'pass'
                                                            ? 'text-brand'
                                                            : rule.status === 'warning'
                                                              ? 'text-warn'
                                                              : 'text-danger-ink'
                                                    )}
                                                    aria-hidden
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div>
                                                            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                                                                {rule.category}
                                                            </p>
                                                            <p className="mt-0.5 text-[12px] font-medium text-ink">{rule.requirement}</p>
                                                        </div>
                                                        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', complianceMeta[rule.status].className)}>
                                                            {t(complianceMeta[rule.status].label)}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">{rule.evidence}</p>
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    </div>
                )}
            </div>
        </div>
    );
}

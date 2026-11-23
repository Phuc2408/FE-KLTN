'use client';

import { useCallback, useEffect, useState } from 'react';
import {
    BookCheck,
    ClipboardCheck,
    FileCheck2,
    LayoutDashboard,
    Sparkles,
    TriangleAlert,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import AiDetectorPanel from '@/features/ai/components/AiDetectorPanel';
import { AiDetectionResult } from '@/features/ai/types/ai.type';
import { useAcademicReview } from '../hooks/useAcademicReview';
import { useResearchAssistant } from '../hooks/useResearchAssistant';
import { GuidelineInput, ResearchModule } from '../types/research.type';
import GuidelinePanel from './GuidelinePanel';
import ReferencePanel from './ReferencePanel';
import ResearchOverview from './ResearchOverview';
import ReviewPanel from './ReviewPanel';
import { msg, useT } from '@/lib/i18n';

const navigation: Array<{ id: ResearchModule; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: msg("Overview"), icon: LayoutDashboard },
    { id: 'review', label: msg("Reviewers"), icon: ClipboardCheck },
    { id: 'ai', label: 'AI', icon: Sparkles },
    { id: 'guideline', label: msg("Guideline"), icon: FileCheck2 },
    { id: 'references', label: msg("Reference"), icon: BookCheck },
];

const ignoreFailure = <T,>(promise: Promise<T>) => promise.catch(() => undefined);

interface ResearchAssistantPanelProps {
    filename: string;
    getSource: () => string;
    aiResult: AiDetectionResult | null;
    isAiScanning: boolean;
    aiError: string | null;
    scannedSelection: boolean;
    hasSelection: boolean;
    hasDocument: boolean;
    canScanAi: boolean;
    isAiStale: boolean;
    canScanWholeDocument: boolean;
    isPreparingDocument: boolean;
    scannedDocument: boolean;
    onScanWholeDocument: () => void | Promise<void>;
    onScanDocument: () => void | Promise<void>;
    onScanSelection: () => void | Promise<void>;
    onScanFile: (file: File) => void | Promise<void>;
    onScanText: (text: string) => void | Promise<void>;
    onCancelAi: () => void;
    onJumpToLine: (line: number) => void;
    onApplyReplacement: (original: string, replacement: string) => boolean;
}

export default function ResearchAssistantPanel({
    filename,
    getSource,
    aiResult,
    isAiScanning,
    aiError,
    scannedSelection,
    hasSelection,
    hasDocument,
    canScanAi,
    isAiStale,
    canScanWholeDocument,
    isPreparingDocument,
    scannedDocument,
    onScanWholeDocument,
    onScanDocument,
    onScanSelection,
    onScanFile,
    onScanText,
    onCancelAi,
    onJumpToLine,
    onApplyReplacement,
}: ResearchAssistantPanelProps) {
    const { t } = useT();
    const [activeModule, setActiveModule] = useState<ResearchModule>('overview');
    const [guidelineInput, setGuidelineInput] = useState<GuidelineInput | null>(null);
    const [isRunningAll, setIsRunningAll] = useState(false);
    const assistant = useResearchAssistant(getSource);
    const academic = useAcademicReview(getSource, onApplyReplacement);
    const runAcademic = academic.run;

    useEffect(() => useAcademicMarksStore.subscribe((state, previous) => {
        if (state.picked && state.picked !== previous.picked) setActiveModule('review');
    }), []);

    const handleRunAll = useCallback(async () => {
        if (isRunningAll) {
            return;
        }

        setIsRunningAll(true);
        try {
            const tasks: Array<Promise<unknown>> = [
                ignoreFailure(assistant.runReview()),
                ignoreFailure(runAcademic()),
                ignoreFailure(assistant.runReferences()),
                ignoreFailure(Promise.resolve(onScanWholeDocument())),
            ];
            if (guidelineInput) {
                tasks.push(ignoreFailure(assistant.runGuideline(guidelineInput)));
            }

            await Promise.all(tasks);
            setActiveModule('overview');
        } finally {
            setIsRunningAll(false);
        }
    }, [assistant, guidelineInput, isRunningAll, onScanWholeDocument, runAcademic]);

    const run = (action: () => Promise<unknown>) => {
        void ignoreFailure(action());
    };

    const renderModule = () => {
        switch (activeModule) {
            case 'review':
                return (
                    <ReviewPanel
                        state={assistant.review}
                        academic={academic}
                        onRun={() => {
                            run(assistant.runReview);
                            if (academic.state.status !== 'running') run(academic.run);
                        }}
                        onJumpToLine={onJumpToLine}
                        onApplyReplacement={onApplyReplacement}
                    />
                );
            case 'ai':
                return (
                    <AiDetectorPanel
                        result={aiResult}
                        isScanning={isAiScanning}
                        error={aiError}
                        scannedSelection={scannedSelection}
                        hasSelection={hasSelection}
                        hasDocument={hasDocument}
                        canScan={canScanAi}
                        isStale={isAiStale}
                        canScanWholeDocument={canScanWholeDocument}
                        isPreparingDocument={isPreparingDocument}
                        scannedDocument={scannedDocument}
                        onScanWholeDocument={onScanWholeDocument}
                        onScanDocument={onScanDocument}
                        onScanSelection={onScanSelection}
                        onScanFile={onScanFile}
                        onScanText={onScanText}
                        onCancel={onCancelAi}
                    />
                );
            case 'guideline':
                return (
                    <GuidelinePanel
                        state={assistant.guideline}
                        input={guidelineInput}
                        onInputChange={setGuidelineInput}
                        onRun={(input) => run(() => assistant.runGuideline(input))}
                    />
                );
            case 'references':
                return (
                    <ReferencePanel
                        state={assistant.references}
                        onRun={() => run(assistant.runReferences)}
                        onJumpToLine={onJumpToLine}
                    />
                );
            default:
                return (
                    <ResearchOverview
                        filename={filename}
                        review={assistant.review}
                        guideline={assistant.guideline}
                        references={assistant.references}
                        aiResult={aiResult}
                        isAiScanning={isAiScanning}
                        aiError={aiError}
                        guidelineReady={Boolean(guidelineInput)}
                        isRunningAll={isRunningAll || isAiScanning}
                        isStale={assistant.isStale || isAiStale}
                        onRunAll={() => void handleRunAll()}
                        onSelectModule={setActiveModule}
                    />
                );
        }
    };

    return (
        <div className="flex h-full flex-col overflow-hidden bg-surface">
            <nav
                aria-label={t("Research Assistant modules")}
                className="scrollbar-slim flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-surface px-2"
            >
                {navigation.map((item) => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveModule(item.id)}
                            aria-current={activeModule === item.id ? 'page' : undefined}
                            title={t(item.label)}
                            className={cn(
                                'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors',
                                activeModule === item.id
                                    ? 'bg-brand-soft text-brand-soft-ink'
                                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                            )}
                        >
                            <Icon className="size-3.5" aria-hidden />
                            {t(item.label)}
                        </button>
                    );
                })}
            </nav>

            {assistant.isStale && activeModule !== 'overview' && (
                <div className="flex shrink-0 items-center gap-1.5 border-b border-warn-line bg-warn-soft px-3 py-1.5 text-[10.5px] text-warn-ink">
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden />{t("The source changed; these results may be out of date.")}</div>
            )}

            <div className="min-h-0 flex-1 overflow-hidden">{renderModule()}</div>
        </div>
    );
}

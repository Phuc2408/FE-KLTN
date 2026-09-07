'use client';

import { useCallback, useState } from 'react';
import {
    BarChart3,
    BookCheck,
    ClipboardCheck,
    FileCheck2,
    Fingerprint,
    LayoutDashboard,
    Shapes,
    Sparkles,
    TriangleAlert,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import AiDetectorPanel from '@/features/ai/components/AiDetectorPanel';
import { AiDetectionResult, AiSentence } from '@/features/ai/types/ai.type';
import { useResearchAssistant } from '../hooks/useResearchAssistant';
import { FigureDraft, GuidelineInput, ResearchModule } from '../types/research.type';
import FigurePanel from './FigurePanel';
import GuidelinePanel from './GuidelinePanel';
import PlagiarismPanel from './PlagiarismPanel';
import ReferencePanel from './ReferencePanel';
import ReportPanel from './ReportPanel';
import ResearchOverview from './ResearchOverview';
import ReviewPanel from './ReviewPanel';

const navigation: Array<{ id: ResearchModule; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'review', label: 'Review', icon: ClipboardCheck },
    { id: 'ai', label: 'AI', icon: Sparkles },
    { id: 'plagiarism', label: 'Đạo văn', icon: Fingerprint },
    { id: 'guideline', label: 'Guideline', icon: FileCheck2 },
    { id: 'references', label: 'Reference', icon: BookCheck },
    { id: 'report', label: 'Báo cáo', icon: BarChart3 },
    { id: 'figures', label: 'Hình', icon: Shapes },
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
    onScanDocument: () => void | Promise<void>;
    onScanSelection: () => void | Promise<void>;
    onJumpToLine: (line: number) => void;
    onApplyAiSuggestion: (sentence: AiSentence) => void;
    onApplyReplacement: (original: string, replacement: string) => boolean;
    onInsertFigure: (file: File) => Promise<void>;
}

export default function ResearchAssistantPanel({
    filename,
    getSource,
    aiResult,
    isAiScanning,
    aiError,
    scannedSelection,
    hasSelection,
    onScanDocument,
    onScanSelection,
    onJumpToLine,
    onApplyAiSuggestion,
    onApplyReplacement,
    onInsertFigure,
}: ResearchAssistantPanelProps) {
    const [activeModule, setActiveModule] = useState<ResearchModule>('overview');
    const [guidelineInput, setGuidelineInput] = useState<GuidelineInput | null>(null);
    const [isRunningAll, setIsRunningAll] = useState(false);
    const assistant = useResearchAssistant(getSource);

    const handleRunAll = useCallback(async () => {
        if (isRunningAll) {
            return;
        }

        setIsRunningAll(true);
        try {
            const tasks: Array<Promise<unknown>> = [
                ignoreFailure(assistant.runReview()),
                ignoreFailure(assistant.runPlagiarism()),
                ignoreFailure(assistant.runReferences()),
                ignoreFailure(Promise.resolve(onScanDocument())),
            ];
            if (guidelineInput) {
                tasks.push(ignoreFailure(assistant.runGuideline(guidelineInput)));
            }

            await Promise.all(tasks);
            setActiveModule('report');
        } finally {
            setIsRunningAll(false);
        }
    }, [assistant, guidelineInput, isRunningAll, onScanDocument]);

    const run = (action: () => Promise<unknown>) => {
        void ignoreFailure(action());
    };

    const renderModule = () => {
        switch (activeModule) {
            case 'review':
                return (
                    <ReviewPanel
                        state={assistant.review}
                        onRun={() => run(assistant.runReview)}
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
                        onScanDocument={onScanDocument}
                        onScanSelection={onScanSelection}
                        onJumpToLine={onJumpToLine}
                        onApplySuggestion={onApplyAiSuggestion}
                    />
                );
            case 'plagiarism':
                return (
                    <PlagiarismPanel
                        state={assistant.plagiarism}
                        onRun={() => run(assistant.runPlagiarism)}
                        onJumpToLine={onJumpToLine}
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
            case 'report':
                return (
                    <ReportPanel
                        review={assistant.review}
                        aiResult={aiResult}
                        plagiarism={assistant.plagiarism}
                        guideline={assistant.guideline}
                        references={assistant.references}
                        isRunningAll={isRunningAll}
                        onRunAll={() => void handleRunAll()}
                        onJumpToLine={onJumpToLine}
                    />
                );
            case 'figures':
                return (
                    <FigurePanel
                        state={assistant.figure}
                        onGenerate={(prompt: string, options: Pick<FigureDraft, 'layout' | 'palette'>) =>
                            run(() => assistant.generateFigure(prompt, options))
                        }
                        onInsert={onInsertFigure}
                    />
                );
            default:
                return (
                    <ResearchOverview
                        filename={filename}
                        review={assistant.review}
                        plagiarism={assistant.plagiarism}
                        guideline={assistant.guideline}
                        references={assistant.references}
                        aiResult={aiResult}
                        isAiScanning={isAiScanning}
                        guidelineReady={Boolean(guidelineInput)}
                        isRunningAll={isRunningAll}
                        isStale={assistant.isStale}
                        onRunAll={() => void handleRunAll()}
                        onSelectModule={setActiveModule}
                    />
                );
        }
    };

    return (
        <div className="flex h-full flex-col overflow-hidden bg-surface">
            <nav
                aria-label="Các module Research Assistant"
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
                            title={item.label}
                            className={cn(
                                'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors',
                                activeModule === item.id
                                    ? 'bg-brand-soft text-brand-soft-ink'
                                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                            )}
                        >
                            <Icon className="size-3.5" aria-hidden />
                            {item.label}
                        </button>
                    );
                })}
            </nav>

            {assistant.isStale && activeModule !== 'overview' && (
                <div className="flex shrink-0 items-center gap-1.5 border-b border-warn-line bg-warn-soft px-3 py-1.5 text-[10.5px] text-warn-ink">
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                    Source đã đổi; kết quả hiện tại có thể đã cũ.
                </div>
            )}

            <div className="min-h-0 flex-1 overflow-hidden">{renderModule()}</div>
        </div>
    );
}

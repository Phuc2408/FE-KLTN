'use client';

import { memo } from 'react';
import { Download, ExternalLink, FileText, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import AiDetectorPanel from '@/features/ai/components/AiDetectorPanel';
import { AiDetectionResult, AiSentence } from '@/features/ai/types/ai.type';
import PdfPreview from './PdfPreview';

export type PreviewTab = 'pdf' | 'ai';

interface PreviewPaneProps {
    width: number;
    activeTab: PreviewTab;
    onTabChange: (tab: PreviewTab) => void;
    showAiTab: boolean;

    // PDF
    pdfUrl: string | null;
    isCompiling: boolean;
    isResizing: boolean;
    hasCompileError: boolean;

    // AI
    aiResult: AiDetectionResult | null;
    isScanning: boolean;
    aiError: string | null;
    scannedSelection: boolean;
    hasSelection: boolean;
    onScanDocument: () => void;
    onScanSelection: () => void;
    onJumpToLine: (line: number) => void;
    onApplySuggestion: (sentence: AiSentence) => void;
}

/** Memoised so typing in the editor does not re-render the PDF/AI panel. */
function PreviewPane({
    width,
    activeTab,
    onTabChange,
    showAiTab,
    pdfUrl,
    isCompiling,
    isResizing,
    hasCompileError,
    aiResult,
    isScanning,
    aiError,
    scannedSelection,
    hasSelection,
    onScanDocument,
    onScanSelection,
    onJumpToLine,
    onApplySuggestion,
}: PreviewPaneProps) {
    const highRiskCount =
        aiResult?.sentences.filter((sentence) => sentence.level === 'high').length ?? 0;

    return (
        <aside className="relative flex shrink-0 flex-col bg-viewer" style={{ width }}>
            <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
                <TabButton
                    active={activeTab === 'pdf'}
                    onClick={() => onTabChange('pdf')}
                    icon={<FileText className="size-4" aria-hidden />}
                >
                    PDF
                </TabButton>

                {showAiTab && (
                    <TabButton
                        active={activeTab === 'ai'}
                        onClick={() => onTabChange('ai')}
                        icon={<Sparkles className="size-4" aria-hidden />}
                        badge={highRiskCount > 0 ? highRiskCount : undefined}
                    >
                        Kiểm tra AI
                    </TabButton>
                )}

                {activeTab === 'pdf' && pdfUrl && (
                    <span className="ml-auto flex items-center gap-0.5">
                        <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Mở trong tab mới"
                            aria-label="Mở PDF trong tab mới"
                            className="grid size-7 place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                            <ExternalLink className="size-4" aria-hidden />
                        </a>
                        <a
                            href={pdfUrl}
                            download
                            title="Tải PDF"
                            aria-label="Tải PDF"
                            className="grid size-7 place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                            <Download className="size-4" aria-hidden />
                        </a>
                    </span>
                )}
            </div>

            {activeTab === 'pdf' ? (
                <PdfPreview
                    pdfUrl={pdfUrl}
                    isCompiling={isCompiling}
                    isResizing={isResizing}
                    hasError={hasCompileError}
                />
            ) : (
                <div className="flex-1 overflow-hidden">
                    <AiDetectorPanel
                        result={aiResult}
                        isScanning={isScanning}
                        error={aiError}
                        scannedSelection={scannedSelection}
                        hasSelection={hasSelection}
                        onScanDocument={onScanDocument}
                        onScanSelection={onScanSelection}
                        onJumpToLine={onJumpToLine}
                        onApplySuggestion={onApplySuggestion}
                    />
                </div>
            )}
        </aside>
    );
}

export default memo(PreviewPane);

function TabButton({
    active,
    onClick,
    icon,
    badge,
    children,
}: {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    badge?: number;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={cn(
                'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors',
                active
                    ? 'bg-brand-soft text-brand-soft-ink'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
            )}
        >
            {icon}
            {children}
            {badge !== undefined && (
                <span className="ml-0.5 rounded-full bg-danger-soft px-1.5 text-[10px] font-semibold text-danger-ink">
                    {badge}
                </span>
            )}
        </button>
    );
}

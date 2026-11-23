'use client';

import { memo, useCallback, useRef, useState } from 'react';
import { ExternalLink, FileText, GraduationCap, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { AiDetectionResult } from '@/features/ai/types/ai.type';
import ResearchAssistantPanel from '@/features/research/components/ResearchAssistantPanel';
import PaperFeedbackPanel from '@/features/conferences/components/PaperFeedbackPanel';
import PdfPreview from './PdfPreview';
import { useT } from '@/lib/i18n';
import PdfPageNavigation from './PdfPageNavigation';
import type { PdfViewerHandle } from '../types/editor.type';

export type PreviewTab = 'pdf' | 'assistant' | 'review';

interface PreviewPaneProps {
    width: number;
    activeTab: PreviewTab;
    onTabChange: (tab: PreviewTab) => void;
    showAssistantTab: boolean;
    showReviewTab: boolean;
    projectId: string;
    projectName: string;
    filename: string;
    getSource: () => string;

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

/** Memoised so typing in the editor does not re-render the PDF/assistant panel. */
function PreviewPane({
    width,
    activeTab,
    onTabChange,
    showAssistantTab,
    showReviewTab,
    projectId,
    projectName,
    filename,
    getSource,
    pdfUrl,
    isCompiling,
    isResizing,
    hasCompileError,
    aiResult,
    isScanning,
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
}: PreviewPaneProps) {
    const { t } = useT();
    const pdfViewerRef = useRef<PdfViewerHandle | null>(null);
    const [pdfPosition, setPdfPosition] = useState<{ url: string; page: number; total: number } | null>(null);
    const position = pdfPosition?.url === pdfUrl ? pdfPosition : null;
    const handlePdfPageChange = useCallback((page: number, total: number) => {
        if (pdfUrl) setPdfPosition({ url: pdfUrl, page, total });
    }, [pdfUrl]);

    const highRiskCount =
        aiResult?.n_flagged_units ?? 0;

    return (
        // Below lg the three panes would each collapse to a sliver, so the
        // preview steps aside; the PDF stays reachable from the header.
        <aside
            className="relative hidden shrink-0 flex-col bg-viewer lg:flex"
            style={{ width }}
        >
            {/* The pane is user-resizable, so labels respond to its width (container
                query), not the viewport: below 28rem the long ones become icons. */}
            <div className="@container flex h-11 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
                <TabButton
                    active={activeTab === 'pdf'}
                    onClick={() => onTabChange('pdf')}
                    icon={<FileText className="size-4" aria-hidden />}
                    label={t("PDF")}
                />

                {showAssistantTab && (
                    <TabButton
                        active={activeTab === 'assistant'}
                        onClick={() => onTabChange('assistant')}
                        icon={<Sparkles className="size-4" aria-hidden />}
                        badge={highRiskCount > 0 ? highRiskCount : undefined}
                        label={t("Research Assistant")}
                        collapsible
                    />
                )}

                {showReviewTab && (
                    <TabButton
                        active={activeTab === 'review'}
                        onClick={() => onTabChange('review')}
                        icon={<GraduationCap className="size-4" aria-hidden />}
                        label={t("Review")}
                    />
                )}

                {/* Downloading lives in the header's PDF button, so it is not repeated here. */}
                {activeTab === 'pdf' && pdfUrl && (
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                        {position && (
                            <PdfPageNavigation
                                key={pdfUrl}
                                page={position.page}
                                total={position.total}
                                onNavigate={(page) => pdfViewerRef.current?.goToPage(page)}
                            />
                        )}
                        <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={t("Open in a new tab")}
                            aria-label={t("Open the PDF in a new tab")}
                            className="grid size-7 place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                            <ExternalLink className="size-4" aria-hidden />
                        </a>
                    </div>
                )}
            </div>

            <div className={cn('min-h-0 flex-1', activeTab === 'pdf' ? 'block' : 'hidden')}>
                <PdfPreview
                    pdfUrl={pdfUrl}
                    isCompiling={isCompiling}
                    isResizing={isResizing}
                    hasError={hasCompileError}
                    onPageChange={handlePdfPageChange}
                    navigationRef={pdfViewerRef}
                />
            </div>

            {showAssistantTab && (
                <div className={cn('min-h-0 flex-1 overflow-hidden', activeTab === 'assistant' ? 'block' : 'hidden')}>
                    <ResearchAssistantPanel
                        filename={filename}
                        getSource={getSource}
                        aiResult={aiResult}
                        isAiScanning={isScanning}
                        aiError={aiError}
                        scannedSelection={scannedSelection}
                        hasSelection={hasSelection}
                        hasDocument={hasDocument}
                        canScanAi={canScanAi}
                        isAiStale={isAiStale}
                        canScanWholeDocument={canScanWholeDocument}
                        isPreparingDocument={isPreparingDocument}
                        scannedDocument={scannedDocument}
                        onScanWholeDocument={onScanWholeDocument}
                        onScanDocument={onScanDocument}
                        onScanSelection={onScanSelection}
                        onScanFile={onScanFile}
                        onScanText={onScanText}
                        onCancelAi={onCancelAi}
                        onJumpToLine={onJumpToLine}
                        onApplyReplacement={onApplyReplacement}
                    />
                </div>
            )}

            {showReviewTab && (
                <div className={cn('min-h-0 flex-1 overflow-hidden', activeTab === 'review' ? 'block' : 'hidden')}>
                    <PaperFeedbackPanel
                        projectId={projectId}
                        projectName={projectName}
                        pdfUrl={pdfUrl}
                        isCompiling={isCompiling}
                        active={activeTab === 'review'}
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
    label,
    collapsible = false,
}: {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    badge?: number;
    label: string;
    /** Shows only the icon (label kept as tooltip and accessible name) in a narrow pane. */
    collapsible?: boolean;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsible ? label : undefined}
            title={collapsible ? label : undefined}
            className={cn(
                'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors',
                active
                    ? 'bg-brand-soft text-brand-soft-ink'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
            )}
        >
            {icon}
            <span className={collapsible ? 'hidden @[28rem]:inline' : undefined}>{label}</span>
            {badge !== undefined && (
                <span className="ml-0.5 rounded-full bg-danger-soft px-1.5 text-[10px] font-semibold text-danger-ink">
                    {badge}
                </span>
            )}
        </button>
    );
}

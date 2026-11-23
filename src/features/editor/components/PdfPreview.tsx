'use client';

import dynamic from 'next/dynamic';
import type { Ref } from 'react';
import { FileText } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import type { PdfViewerHandle } from '../types/editor.type';

const PdfDocumentViewer = dynamic(() => import('./PdfDocumentViewer'), {
    ssr: false,
    loading: () => <OpeningPdf />,
});

function OpeningPdf() {
    const { t } = useT();
    return <p className="p-8 text-center text-sm text-white/70">{t("Opening PDF…")}</p>;
}

interface PdfPreviewProps {
    pdfUrl: string | null;
    isCompiling: boolean;
    isResizing: boolean;
    hasError: boolean;
    onPageChange: (page: number, total: number) => void;
    navigationRef: Ref<PdfViewerHandle>;
}

/** Body of the PDF tab. The surrounding panel/tab bar lives in PreviewPane. */
export default function PdfPreview({ pdfUrl, isCompiling, isResizing, hasError, onPageChange, navigationRef }: PdfPreviewProps) {
    const { t } = useT();
    return (
        <div className="relative h-full w-full flex-1 overflow-hidden bg-viewer">
            {pdfUrl ? (
                <div className={cn('h-full w-full', isResizing && 'pointer-events-none')}>
                    <PdfDocumentViewer key={pdfUrl} url={pdfUrl} onPageChange={onPageChange} navigationRef={navigationRef} />
                </div>
            ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                    <FileText className="size-14 text-white/15" strokeWidth={1} aria-hidden />
                    <p className="mt-4 text-sm font-medium text-white/70">
                        {hasError ? t("Compile failed") : t("Nothing to preview yet")}
                    </p>
                    <p className="mt-1.5 max-w-[250px] text-xs leading-relaxed text-white/40">
                        {hasError
                            ? t("See the error panel below the editor for the lines to fix.")
                            : t("Click Compile in the toolbar to build the document; the PDF appears here.")}
                    </p>
                </div>
            )}

            {isCompiling && (
                <div className="absolute inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface px-6 py-5 shadow-pop">
                        <span
                            className="size-7 animate-spin rounded-full border-[3px] border-brand border-t-transparent"
                            aria-hidden
                        />
                        <span className="text-[13px] font-medium text-ink">{t("Compiling TeX…")}</span>
                    </div>
                </div>
            )}
        </div>
    );
}

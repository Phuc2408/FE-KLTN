import { FileText } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

interface PdfPreviewProps {
    pdfUrl: string | null;
    isCompiling: boolean;
    isResizing: boolean;
    hasError: boolean;
}

/** Body of the PDF tab. The surrounding panel/tab bar lives in PreviewPane. */
export default function PdfPreview({ pdfUrl, isCompiling, isResizing, hasError }: PdfPreviewProps) {
    const { t } = useT();
    return (
        <div className="relative h-full w-full flex-1 overflow-hidden bg-viewer">
            {pdfUrl ? (
                <iframe
                    src={`${pdfUrl}#toolbar=0&view=FitH&navpanes=0`}
                    title={t("PDF preview")}
                    className={cn('h-full w-full border-none', isResizing && 'pointer-events-none')}
                />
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

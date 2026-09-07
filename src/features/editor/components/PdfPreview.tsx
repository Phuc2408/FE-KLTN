import { FileText } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PdfPreviewProps {
    pdfUrl: string | null;
    isCompiling: boolean;
    isResizing: boolean;
    hasError: boolean;
}

/** Body of the PDF tab. The surrounding panel/tab bar lives in PreviewPane. */
export default function PdfPreview({ pdfUrl, isCompiling, isResizing, hasError }: PdfPreviewProps) {
    return (
        <div className="relative h-full w-full flex-1 overflow-hidden bg-viewer">
            {pdfUrl ? (
                <iframe
                    src={`${pdfUrl}#toolbar=0&view=FitH&navpanes=0`}
                    title="Xem trước PDF"
                    className={cn('h-full w-full border-none', isResizing && 'pointer-events-none')}
                />
            ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                    <FileText className="size-14 text-white/15" strokeWidth={1} aria-hidden />
                    <p className="mt-4 text-sm font-medium text-white/70">
                        {hasError ? 'Biên dịch thất bại' : 'Chưa có gì để xem trước'}
                    </p>
                    <p className="mt-1.5 max-w-[250px] text-xs leading-relaxed text-white/40">
                        {hasError
                            ? 'Xem bảng lỗi phía dưới khung soạn thảo để biết cần sửa dòng nào.'
                            : 'Bấm Compile trên thanh công cụ để dựng tài liệu, PDF sẽ hiện ở đây.'}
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
                        <span className="text-[13px] font-medium text-ink">Đang biên dịch TeX…</span>
                    </div>
                </div>
            )}
        </div>
    );
}

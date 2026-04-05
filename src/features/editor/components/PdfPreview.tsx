import React from 'react';
import { Eye, FileText } from 'lucide-react';

interface PdfPreviewProps {
    pdfUrl: string | null;
    width: number;
    isCompiling: boolean;
    isResizing: boolean;
}

export default function PdfPreview({ pdfUrl, width, isCompiling, isResizing }: PdfPreviewProps) {
    return (
        <aside
            className="bg-[#525659] flex flex-col relative shrink-0 shadow-inner"
            style={{ width: width }}
        >
            <div className="flex items-center justify-between px-4 py-2 bg-[#f9fafb] border-b border-gray-300 shrink-0 h-[45px]">
                <div className="flex items-center gap-2 text-sm text-gray-700 font-medium">
                    <Eye size={16} className="text-green-600" /> <span>PDF Preview</span>
                </div>
                {pdfUrl && <span className="text-xs text-gray-400 italic">Rendered via Backend</span>}
            </div>

            <div className="flex-1 bg-[#525659] relative w-full h-full overflow-hidden">
                {pdfUrl ? (
                    <iframe
                        src={`${pdfUrl}#toolbar=0&view=FitH&navpanes=0`}
                        className={`w-full h-full border-none ${isResizing ? 'pointer-events-none' : ''}`}
                        title="PDF Preview"
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
                        <FileText size={64} strokeWidth={1} className="opacity-20 mb-4" />
                        <p className="text-sm">Document not compiled yet.</p>
                    </div>
                )}

                {isCompiling && (
                    <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] flex flex-col items-center justify-center z-50">
                        <div className="bg-white p-4 rounded-lg shadow-xl flex flex-col items-center gap-3">
                            <div className="animate-spin h-8 w-8 border-4 border-green-600 border-t-transparent rounded-full"></div>
                            <span className="text-sm font-semibold text-gray-700">Compiling TeX...</span>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}
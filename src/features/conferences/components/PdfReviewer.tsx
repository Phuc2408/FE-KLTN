'use client';

import { useEffect, useRef, useState } from 'react';
import { Document, Page } from 'react-pdf';
import { FileText, Loader2, MessageSquarePlus } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { PaperComment } from '../types/conference.type';
import { orderComments } from '../utils/paper';
import '../utils/pdfjs';
import { CommentComposer } from './CommentComposer';

const MAX_PAGE_WIDTH = 920;

interface Draft {
    page: number;
    x: number;
    y: number;
}

interface PdfReviewerProps {
    file: Blob | null;
    comments: PaperComment[];
    activeCommentId: string | null;
    onSelectComment: (commentId: string | null) => void;
    canComment: boolean;
    onAddComment: (draft: Draft & { text: string; images: File[] }) => Promise<void>;
}

/**
 * Renders a PDF with pdf.js so comments can be pinned to a spot on a page —
 * the browser's built-in viewer (an iframe) hides its coordinates.
 * Must be loaded with `next/dynamic` and `ssr: false`; key it by version so
 * switching versions starts from a clean page count and no open draft.
 */
export default function PdfReviewer({
    file,
    comments,
    activeCommentId,
    onSelectComment,
    canComment,
    onAddComment,
}: PdfReviewerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const pinRefs = useRef(new Map<string, HTMLButtonElement>());
    const [pageCount, setPageCount] = useState(0);
    const [width, setWidth] = useState(0);
    const [draft, setDraft] = useState<Draft | null>(null);

    useEffect(() => {
        const element = containerRef.current;
        if (!element) {
            return;
        }

        const observer = new ResizeObserver(([entry]) => {
            setWidth(Math.min(MAX_PAGE_WIDTH, Math.floor(entry.contentRect.width) - 48));
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (activeCommentId) {
            pinRefs.current.get(activeCommentId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [activeCommentId]);

    const ordered = orderComments(comments);
    const numberOf = new Map(ordered.map((comment, index) => [comment.id, index + 1]));

    const handlePageClick = (page: number, event: React.MouseEvent<HTMLDivElement>) => {
        if (!canComment || (event.target as HTMLElement).closest('[data-pin],[data-draft]')) {
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        setDraft({
            page,
            x: (event.clientX - rect.left) / rect.width,
            y: (event.clientY - rect.top) / rect.height,
        });
        onSelectComment(null);
    };

    /** Errors propagate so the composer keeps the draft open and shows them. */
    const saveDraft = async (text: string, images: File[]) => {
        if (!draft) return;
        await onAddComment({ ...draft, text, images });
        setDraft(null);
    };

    return (
        <div ref={containerRef} className="scrollbar-slim relative h-full overflow-auto bg-viewer">
            {!file ? (
                <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                    <FileText className="size-14 text-white/15" strokeWidth={1} aria-hidden />
                    <p className="mt-4 text-sm font-medium text-white/70">Chưa có bản PDF nào được gửi</p>
                </div>
            ) : (
                <>
                    {canComment && (
                        <p className="sticky top-0 z-[var(--z-sticky)] flex items-center justify-center gap-2 bg-viewer/90 py-2 text-xs text-white/70 backdrop-blur-sm">
                            <MessageSquarePlus className="size-3.5" aria-hidden />
                            Bấm vào vị trí bất kỳ trên trang để ghim góp ý
                        </p>
                    )}

                    <Document
                        file={file}
                        onLoadSuccess={({ numPages }) => setPageCount(numPages)}
                        loading={
                            <div className="flex items-center justify-center gap-2 py-20 text-sm text-white/70">
                                <Loader2 className="size-4 animate-spin" aria-hidden /> Đang mở PDF…
                            </div>
                        }
                        error={
                            <p className="py-20 text-center text-sm text-white/70">Không mở được file PDF.</p>
                        }
                        className="flex flex-col items-center gap-5 px-6 py-6"
                    >
                        {width > 0 &&
                            Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                                <div
                                    key={page}
                                    onClick={(event) => handlePageClick(page, event)}
                                    className={cn('relative bg-white shadow-pop', canComment && 'cursor-crosshair')}
                                >
                                    <Page
                                        pageNumber={page}
                                        width={width}
                                        renderTextLayer={false}
                                        renderAnnotationLayer={false}
                                    />

                                    <span className="absolute bottom-2 right-3 text-[10.5px] font-medium text-black/35">
                                        Trang {page}/{pageCount}
                                    </span>

                                    {ordered
                                        .filter((comment) => comment.page === page)
                                        .map((comment) => (
                                            <button
                                                key={comment.id}
                                                ref={(element) => {
                                                    if (element) pinRefs.current.set(comment.id, element);
                                                    else pinRefs.current.delete(comment.id);
                                                }}
                                                type="button"
                                                data-pin
                                                onClick={() => onSelectComment(comment.id)}
                                                title={comment.text || `${comment.attachments.length} ảnh`}
                                                aria-label={`Góp ý ${numberOf.get(comment.id)}: ${comment.text || 'ảnh đính kèm'}`}
                                                style={{ left: `${comment.x * 100}%`, top: `${comment.y * 100}%` }}
                                                className={cn(
                                                    'absolute grid size-7 -translate-x-1/2 -translate-y-full cursor-pointer place-items-center rounded-full rounded-bl-none border-2 border-white text-[11px] font-bold shadow-pop transition-transform',
                                                    comment.resolved
                                                        ? 'bg-ink-subtle text-white'
                                                        : 'bg-danger text-danger-fg',
                                                    comment.id === activeCommentId && 'z-[1] scale-125 ring-4 ring-brand-line'
                                                )}
                                            >
                                                {numberOf.get(comment.id)}
                                            </button>
                                        ))}

                                    {draft?.page === page && (
                                        <div
                                            data-draft
                                            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
                                            className="absolute z-[2] cursor-default"
                                        >
                                            <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-pop" />
                                            <CommentComposer
                                                onSave={(text, images) => saveDraft(text, images)}
                                                onCancel={() => setDraft(null)}
                                                className={cn('absolute top-3', draft.x > 0.6 ? 'right-0' : 'left-0')}
                                            />
                                        </div>
                                    )}
                                </div>
                            ))}
                    </Document>
                </>
            )}
        </div>
    );
}

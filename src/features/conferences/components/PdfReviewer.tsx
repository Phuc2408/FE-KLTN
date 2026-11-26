'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Document, Page } from 'react-pdf';
import { FileText, Loader2, Maximize2, MessageSquarePlus, Minus, MousePointer2, Plus } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import type { CommentDraft, PaperComment, PdfTextSelection } from '../types/conference.type';
import { orderComments } from '../utils/paper';
import { selectionFromRects } from '../utils/pdf-selection';
import '../utils/pdfjs';
import 'react-pdf/dist/Page/TextLayer.css';
import { useT } from '@/lib/i18n';

interface PdfReviewerProps {
    file: Blob | null;
    comments: PaperComment[];
    activeCommentId: string | null;
    onSelectComment: (commentId: string | null) => void;
    canComment: boolean;
    draft: CommentDraft | null;
    onDraft: (draft: CommentDraft) => void;
}

/** Select text to comment; point annotations are an explicit mode for figures/scans. */
export default function PdfReviewer({
    file,
    comments,
    activeCommentId,
    onSelectComment,
    canComment,
    draft,
    onDraft,
}: PdfReviewerProps) {
    const { t } = useT();
    const containerRef = useRef<HTMLDivElement>(null);
    const pageRefs = useRef(new Map<number, HTMLDivElement>());
    const pinRefs = useRef(new Map<string, HTMLButtonElement>());
    const [pageCount, setPageCount] = useState(0);
    // The page chosen in the toolbar's jump list; scrolling the PDF does not change it, as before.
    const [jumpPage, setJumpPage] = useState('1');
    const [availableWidth, setAvailableWidth] = useState(0);
    const [zoom, setZoom] = useState(1);
    const [pointMode, setPointMode] = useState(false);
    const [pending, setPending] = useState<PdfTextSelection | null>(null);
    const [selectionError, setSelectionError] = useState('');
    const width = Math.round(Math.max(180, Math.min(920, availableWidth - 64)) * zoom);

    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setAvailableWidth(Math.floor(entry.contentRect.width)));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (activeCommentId)
            pinRefs.current.get(activeCommentId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [activeCommentId, pageCount]);

    const captureSelection = useCallback(() => {
        if (!canComment || pointMode) return null;
        const selected = window.getSelection();
        const start = selected?.anchorNode?.parentElement?.closest('.textLayer');
        const end = selected?.focusNode?.parentElement?.closest('.textLayer');
        if (
            !selected?.rangeCount ||
            selected.isCollapsed ||
            !start ||
            !end ||
            !containerRef.current?.contains(start) ||
            !containerRef.current.contains(end)
        ) {
            setPending(null);
            return null;
        }
        try {
            const pages = [...pageRefs.current].map(([page, element]) => ({
                page,
                ...boxOf(element.getBoundingClientRect()),
            }));
            const selection = selectionFromRects(
                selected.toString(),
                [...selected.getRangeAt(0).getClientRects()].map(boxOf),
                pages,
            );
            setPending(selection);
            setSelectionError('');
            return selection;
        } catch (error) {
            setPending(null);
            setSelectionError(error instanceof Error ? error.message : t("Select the passage to comment on again."));
            return null;
        }
    }, [canComment, pointMode, t]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const changed = () => {
            clearTimeout(timer);
            timer = setTimeout(captureSelection, 120);
        };
        document.addEventListener('selectionchange', changed);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('selectionchange', changed);
        };
    }, [captureSelection]);

    const beginSelection = (selection: PdfTextSelection) => {
        const first = selection.rects[0];
        onDraft({ page: first.page, x: first.x, y: first.y + first.height / 2, selection });
        onSelectComment(null);
        setPending(null);
        window.getSelection()?.removeAllRanges();
    };
    const ordered = orderComments(comments).filter(
        (comment): comment is PaperComment & { page: number; x: number; y: number } =>
            comment.page !== null && comment.x !== null && comment.y !== null,
    );
    const numberOf = new Map(ordered.map((comment, index) => [comment.id, index + 1]));
    const lastPending = pending?.rects.at(-1);

    const clickPage = (page: number, event: React.MouseEvent<HTMLDivElement>) => {
        if ((event.target as HTMLElement).closest('[data-pin],[data-selection-action]')) return;
        const box = event.currentTarget.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
        const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
        if (canComment && pointMode) {
            onDraft({ page, x, y });
            onSelectComment(null);
            setPointMode(false);
        } else if (!window.getSelection()?.toString().trim()) {
            const comment = ordered.find((item) =>
                item.selection?.rects.some(
                    (rect) =>
                        rect.page === page &&
                        x >= rect.x &&
                        x <= rect.x + rect.width &&
                        y >= rect.y &&
                        y <= rect.y + rect.height,
                ),
            );
            if (comment) onSelectComment(comment.id);
        }
    };

    return (
        <div
            ref={containerRef}
            role="region"
            aria-label={t("PDF document")}
            tabIndex={0}
            className="scrollbar-slim relative h-full overflow-auto bg-slate-100 outline-none"
            onMouseDownCapture={(event) => {
                const target = event.target as HTMLElement;
                if (target.closest('[data-review-page]') && !target.closest('button'))
                    containerRef.current?.focus({ preventScroll: true });
            }}
            onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.altKey && event.key.toLowerCase() === 'm') {
                    event.preventDefault();
                    const selection = pending ?? captureSelection();
                    if (selection) beginSelection(selection);
                }
                if (event.key === 'Escape') {
                    setPending(null);
                    setPointMode(false);
                }
            }}
        >
            <div className="sticky top-0 z-20 flex min-h-12 flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-600 backdrop-blur">
                <div className="flex items-center rounded-lg border border-line bg-surface">
                    <button
                        type="button"
                        aria-label={t("Zoom out")}
                        onClick={() => setZoom((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10))}
                        disabled={zoom <= 0.5}
                        className="grid size-8 place-items-center disabled:opacity-35"
                    >
                        <Minus className="size-4" aria-hidden />
                    </button>
                    <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
                    <button
                        type="button"
                        aria-label={t("Zoom in")}
                        onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.1) * 10) / 10))}
                        disabled={zoom >= 2}
                        className="grid size-8 place-items-center disabled:opacity-35"
                    >
                        <Plus className="size-4" aria-hidden />
                    </button>
                </div>
                <button
                    type="button"
                    onClick={() => setZoom(1)}
                    title={t("Fit to width")}
                    aria-label={t("Fit to width")}
                    className="grid size-8 place-items-center rounded hover:bg-surface-muted"
                >
                    <Maximize2 className="size-4" aria-hidden />
                </button>
                {pageCount > 0 && (
                    <div className="flex items-center gap-1.5">
                        <span aria-hidden>{t("Page")}</span>
                        <Select
                            value={jumpPage}
                            onChange={(next) => {
                                setJumpPage(next);
                                pageRefs.current.get(Number(next))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            options={Array.from({ length: pageCount }, (_, index) => ({
                                value: String(index + 1),
                                label: `${index + 1}/${pageCount}`,
                            }))}
                            label={t("Go to page")}
                            size="sm"
                        />
                    </div>
                )}
                {canComment && (
                    <button
                        type="button"
                        onClick={() => {
                            setPointMode((value) => !value);
                            setPending(null);
                        }}
                        aria-pressed={pointMode}
                        className={cn(
                            'ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-medium',
                            pointMode ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-white text-ink-muted',
                        )}
                    >
                        <MessageSquarePlus className="size-4" aria-hidden />{t("Pin to a spot")}</button>
                )}
            </div>
            {canComment && file && (
                <p
                    role="note"
                    className="flex items-center justify-center gap-2 px-4 py-2 text-center text-xs text-ink-muted"
                >
                    <MousePointer2 className="size-3.5 shrink-0" aria-hidden />
                    {pointMode
                        ? t("Click the figure or spot you want to comment on.")
                        : t("Select the passage to comment on, then choose “Add comment”.")}
                </p>
            )}
            {selectionError && (
                <p role="alert" className="px-4 py-2 text-center text-xs text-danger-ink">
                    {selectionError}
                </p>
            )}
            {!file ? (
                <div className="flex min-h-[45vh] flex-col items-center justify-center px-8 text-center text-ink-muted">
                    <FileText className="size-14 text-ink-subtle" strokeWidth={1} aria-hidden />
                    <p className="mt-4 text-sm">{t("No PDF has been submitted yet")}</p>
                </div>
            ) : (
                <Document
                    file={file}
                    onLoadSuccess={({ numPages }) => setPageCount(numPages)}
                    loading={
                        <div className="flex items-center justify-center gap-2 py-20 text-sm text-ink-muted">
                            <Loader2 className="size-4 animate-spin" aria-hidden />{t("Opening the PDF…")}</div>
                    }
                    error={<p className="py-20 text-center text-sm text-danger-ink">{t("Could not open the PDF.")}</p>}
                    onMouseUp={() => {
                        captureSelection();
                    }}
                    className="flex min-w-fit flex-col items-center gap-6 px-8 py-5"
                >
                    {availableWidth > 0 &&
                        Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                            <div
                                key={page}
                                data-review-page={page}
                                ref={(element) => {
                                    if (element) pageRefs.current.set(page, element);
                                    else pageRefs.current.delete(page);
                                }}
                                onClick={(event) => clickPage(page, event)}
                                className={cn(
                                    'relative isolate scroll-mt-16 bg-white shadow-card',
                                    pointMode && "cursor-crosshair select-none [&_.textLayer]:pointer-events-none",
                                )}
                            >
                                <Page pageNumber={page} width={width} renderTextLayer renderAnnotationLayer={false} />
                                <span className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-slate-400">{t("Page {page}/{pageCount}", { page, pageCount })}</span>
                                {ordered.flatMap((comment) =>
                                    (comment.selection?.rects ?? [])
                                        .filter((rect) => rect.page === page)
                                        .map((rect, index) => (
                                            <span
                                                key={`${comment.id}-${index}`}
                                                data-comment-highlight={comment.id}
                                                aria-hidden
                                                className={cn(
                                                    'pointer-events-none absolute z-[3] mix-blend-multiply',
                                                    comment.id === activeCommentId
                                                        ? 'bg-amber-300/75 ring-1 ring-amber-500'
                                                        : 'bg-amber-200/55',
                                                )}
                                                style={rectStyle(rect)}
                                            />
                                        )),
                                )}
                                {[...(draft?.selection?.rects ?? []), ...(pending?.rects ?? [])]
                                    .filter((rect) => rect.page === page)
                                    .map((rect, index) => (
                                        <span
                                            key={`draft-${index}`}
                                            data-draft-highlight
                                            aria-hidden
                                            className="pointer-events-none absolute z-[3] bg-blue-200/60 mix-blend-multiply"
                                            style={rectStyle(rect)}
                                        />
                                    ))}
                                {ordered
                                    .filter((comment) => comment.page === page)
                                    .map((comment) => (
                                        <button
                                            key={comment.id}
                                            type="button"
                                            data-pin
                                            ref={(element) => {
                                                if (element) pinRefs.current.set(comment.id, element);
                                                else pinRefs.current.delete(comment.id);
                                            }}
                                            onClick={() => onSelectComment(comment.id)}
                                            title={comment.text || t("Comment with images")}
                                            aria-label={t("Comment {number}: {text}", { number: numberOf.get(comment.id), text: comment.text || t("attached images") })}
                                            style={{
                                                left: comment.selection ? 'calc(100% + 4px)' : `${comment.x * 100}%`,
                                                top: `${comment.y * 100}%`,
                                            }}
                                            className={cn(
                                                'absolute z-[4] grid size-6 -translate-y-1/2 place-items-center rounded-full border border-white text-[11px] font-bold shadow',
                                                comment.selection ? '' : '-translate-x-1/2',
                                                comment.id === activeCommentId
                                                    ? 'bg-brand text-white ring-2 ring-brand-line'
                                                    : 'bg-white text-brand ring-1 ring-brand-line',
                                            )}
                                        >
                                            {numberOf.get(comment.id)}
                                        </button>
                                    ))}
                                {draft?.page === page && !draft.selection && (
                                    <span
                                        aria-hidden
                                        data-draft-highlight
                                        style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
                                        className="pointer-events-none absolute z-[4] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-4 ring-brand-line"
                                    />
                                )}
                                {pending && lastPending?.page === page && (
                                    <button
                                        type="button"
                                        data-selection-action
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => beginSelection(pending)}
                                        style={{
                                            left: `${Math.min(lastPending.x, 0.65) * 100}%`,
                                            top: `${(lastPending.y + lastPending.height) * 100}%`,
                                        }}
                                        className="absolute z-10 mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-brand-line bg-white px-3 py-2 text-xs font-semibold text-brand shadow-pop"
                                    >
                                        <MessageSquarePlus className="size-4" aria-hidden />{t("Add comment")}</button>
                                )}
                            </div>
                        ))}
                </Document>
            )}
        </div>
    );
}

function boxOf(rect: DOMRect): { left: number; top: number; width: number; height: number } {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
function rectStyle(rect: PdfTextSelection['rects'][number]): React.CSSProperties {
    return {
        left: `${rect.x * 100}%`,
        top: `${rect.y * 100}%`,
        width: `${rect.width * 100}%`,
        height: `${rect.height * 100}%`,
    };
}

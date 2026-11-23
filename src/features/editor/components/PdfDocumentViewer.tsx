'use client';

import { memo, useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Document, Page } from 'react-pdf';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { PdfViewerHandle } from '../types/editor.type';
import { useT } from '@/lib/i18n';
import '@/features/conferences/utils/pdfjs';
import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';

interface PdfDocumentViewerProps {
    url: string;
    onPageChange: (page: number, total: number) => void;
    navigationRef: Ref<PdfViewerHandle>;
}

/** Owns the scroll area so pagination follows the pages actually in view. */
function PdfDocumentViewer({ url, onPageChange, navigationRef }: PdfDocumentViewerProps) {
    const { t } = useT();
    const containerRef = useRef<HTMLDivElement>(null);
    const pageRefs = useRef(new Map<number, HTMLDivElement>());
    const mountedRef = useRef(false);
    const currentPageRef = useRef(1);
    const totalPagesRef = useRef(0);
    const [width, setWidth] = useState(0);
    const [document, setDocument] = useState<{ total: number; aspect: number } | null>(null);
    const [nearbyPages, setNearbyPages] = useState(new Set([1]));
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
        mountedRef.current = true;
        const container = containerRef.current;
        if (!container) return;
        const resize = new ResizeObserver(([entry]) => {
            // A hidden tab has zero width; keep its existing page layout/scroll.
            if (entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
        });
        resize.observe(container);
        return () => {
            mountedRef.current = false;
            resize.disconnect();
        };
    }, []);

    const loaded = useCallback(async (pdf: PDFDocumentProxy) => {
        try {
            const firstPage = await pdf.getPage(1);
            if (!mountedRef.current) return;
            const viewport = firstPage.getViewport({ scale: 1 });
            totalPagesRef.current = pdf.numPages;
            setDocument({ total: pdf.numPages, aspect: viewport.height / viewport.width });
            onPageChange(1, pdf.numPages);
        } catch {
            // A PDF change can destroy this document while its first page loads.
            if (mountedRef.current) setLoadError(true);
        }
    }, [onPageChange]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container || !document || width === 0) return;
        const visible = new Map<number, HTMLElement>();
        let frame = 0;

        const updatePage = () => {
            frame = 0;
            if (!container.clientHeight) return;
            const bounds = container.getBoundingClientRect();
            let page = currentPageRef.current;
            let largest = 0;
            for (const [number, element] of visible) {
                const rect = element.getBoundingClientRect();
                const height = Math.max(0, Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top));
                if (height > largest || (height === largest && number === currentPageRef.current)) {
                    largest = height;
                    page = number;
                }
            }
            if (container.scrollTop <= 1) page = 1;
            else if (container.scrollTop + container.clientHeight >= container.scrollHeight - 1) page = document.total;
            if (page !== currentPageRef.current) {
                currentPageRef.current = page;
                onPageChange(page, document.total);
            }
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(updatePage);
        };
        const visibility = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                const number = Number((entry.target as HTMLElement).dataset.pdfPage);
                if (entry.isIntersecting) visible.set(number, entry.target as HTMLElement);
                else visible.delete(number);
            }
            schedule();
        }, { root: container });
        // Keep page geometry for the whole document, but only render canvases
        // close to the viewport. Long PDFs do not allocate one canvas per page.
        const proximity = new IntersectionObserver((entries) => {
            setNearbyPages((previous) => {
                const next = new Set(previous);
                for (const entry of entries) {
                    const number = Number((entry.target as HTMLElement).dataset.pdfPage);
                    if (entry.isIntersecting) next.add(number);
                    else next.delete(number);
                }
                return next;
            });
        }, { root: container, rootMargin: '100% 0px' });
        for (const element of pageRefs.current.values()) {
            visibility.observe(element);
            proximity.observe(element);
        }
        const resize = new ResizeObserver(schedule);
        resize.observe(container);
        container.addEventListener('scroll', schedule, { passive: true });
        return () => {
            cancelAnimationFrame(frame);
            visibility.disconnect();
            proximity.disconnect();
            resize.disconnect();
            container.removeEventListener('scroll', schedule);
        };
    }, [document, width, onPageChange]);

    const registerPage = useCallback((number: number, element: HTMLDivElement | null) => {
        if (element) pageRefs.current.set(number, element);
        else pageRefs.current.delete(number);
    }, []);

    const goToPage = useCallback((page: number) => {
        const container = containerRef.current;
        const element = pageRefs.current.get(page);
        // React-PDF retains its initial link handler, so read the loaded count
        // from a ref rather than capturing the document's initial null state.
        const total = totalPagesRef.current;
        if (!container || !element || !Number.isInteger(page) || page < 1 || page > total) return;
        const padding = Number.parseFloat(getComputedStyle(container).paddingTop) || 0;
        const top = element.getBoundingClientRect().top - container.getBoundingClientRect().top
            + container.scrollTop - container.clientTop - padding;
        // Jump directly so distant pages do not render every intermediate canvas.
        container.scrollTo({ top, behavior: 'instant' });
        currentPageRef.current = page;
        onPageChange(page, total);
        container.focus({ preventScroll: true });
    }, [onPageChange]);

    useImperativeHandle(navigationRef, () => ({ goToPage }), [goToPage]);

    return (
        <div ref={containerRef} role="region" aria-label={t("PDF preview")} tabIndex={0}
            className="h-full w-full overflow-auto overscroll-contain p-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
            <Document
                file={url}
                onLoadSuccess={loaded}
                onItemClick={({ pageNumber }) => goToPage(pageNumber)}
                externalLinkTarget="_blank"
                externalLinkRel="noopener noreferrer"
                loading={<p className="p-8 text-center text-sm text-white/70">{t("Opening PDF…")}</p>}
                error={<p role="alert" className="p-8 text-center text-sm text-white/70">{t("Could not open the PDF. Compile again or open the PDF in a new tab.")}</p>}
                className="flex min-w-fit flex-col items-center gap-4"
            >
                {loadError && <p role="alert" className="p-8 text-center text-sm text-white/70">{t("Could not read the PDF page. Compile again or open the PDF in a new tab.")}</p>}
                {document && width > 0 && Array.from({ length: document.total }, (_, index) => (
                    <PdfPage key={index + 1} number={index + 1} width={width} aspect={document.aspect}
                        render={nearbyPages.has(index + 1)} register={registerPage} />
                ))}
            </Document>
        </div>
    );
}

export default memo(PdfDocumentViewer);

const PdfPage = memo(function PdfPage({ number, width, aspect, render, register }: {
    number: number;
    width: number;
    aspect: number;
    render: boolean;
    register: (page: number, element: HTMLDivElement | null) => void;
}) {
    const [pageAspect, setPageAspect] = useState(aspect);
    const ref = useCallback((element: HTMLDivElement | null) => register(number, element), [register, number]);
    const loaded = useCallback((page: PDFPageProxy) => {
        const viewport = page.getViewport({ scale: 1 });
        setPageAspect(viewport.height / viewport.width);
    }, []);

    return (
        <div ref={ref} data-pdf-page={number} className="relative shrink-0 bg-white shadow-card"
            style={{ width, aspectRatio: 1 / pageAspect }}>
            {render && <Page pageNumber={number} width={width} onLoadSuccess={loaded}
                renderTextLayer renderAnnotationLayer loading={null} />}
        </div>
    );
});

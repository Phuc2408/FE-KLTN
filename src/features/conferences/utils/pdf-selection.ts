import type { PdfTextSelection } from '../types/conference.type';
import { msg } from '@/lib/i18n';

export interface SelectionBox {
    left: number;
    top: number;
    width: number;
    height: number;
}
export interface SelectionPage extends SelectionBox {
    page: number;
}

/** Store page fractions rather than screen pixels so highlights survive zoom. */
export function selectionFromRects(
    quote: string,
    boxes: SelectionBox[],
    pages: SelectionPage[],
): PdfTextSelection | null {
    const text = quote.replace(/\s+/g, ' ').trim();
    if (!text) return null;
    if (text.length > 4000) throw new Error(msg("Select a shorter passage to comment on (at most 4,000 characters)."));
    const rects: PdfTextSelection['rects'] = [];
    const seen = new Set<string>();
    for (const box of boxes) {
        if (![box.left, box.top, box.width, box.height].every(Number.isFinite) || box.width < 1 || box.height < 1)
            continue;
        for (const page of pages) {
            if (page.width <= 0 || page.height <= 0) continue;
            const left = Math.max(page.left, box.left),
                top = Math.max(page.top, box.top);
            const right = Math.min(page.left + page.width, box.left + box.width);
            const bottom = Math.min(page.top + page.height, box.top + box.height);
            if (right - left < 1 || bottom - top < 1) continue;
            const rect = {
                page: page.page,
                x: (left - page.left) / page.width,
                y: (top - page.top) / page.height,
                width: (right - left) / page.width,
                height: (bottom - top) / page.height,
            };
            const key = [rect.page, rect.x, rect.y, rect.width, rect.height].map((n) => n.toFixed(5)).join(':');
            if (!seen.has(key)) {
                seen.add(key);
                rects.push(rect);
            }
        }
    }
    const lines: PdfTextSelection['rects'] = [];
    for (const rect of rects.sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x)) {
        const previous = lines.at(-1);
        if (
            previous &&
            previous.page === rect.page &&
            Math.abs(previous.y + previous.height / 2 - rect.y - rect.height / 2) <
                Math.min(previous.height, rect.height) * 0.5 &&
            rect.x >= previous.x &&
            rect.x <= previous.x + previous.width + 0.015
        ) {
            const bottom = Math.max(previous.y + previous.height, rect.y + rect.height);
            previous.width = Math.max(previous.x + previous.width, rect.x + rect.width) - previous.x;
            previous.y = Math.min(previous.y, rect.y);
            previous.height = bottom - previous.y;
        } else lines.push({ ...rect });
    }
    if (lines.length > 100) throw new Error(msg("The selected passage is too long. Split it into shorter comments."));
    return lines.length ? { quote: text, rects: lines } : null;
}

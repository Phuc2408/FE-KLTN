import { describe, expect, it } from 'vitest';
import { selectionFromRects } from './pdf-selection';

describe('PDF text-selection geometry', () => {
    const pages = [
        { page: 1, left: 100, top: 100, width: 600, height: 800 },
        { page: 2, left: 100, top: 940, width: 600, height: 800 },
    ];
    it('keeps one quote across pages, deduplicates text-layer rectangles and clips to page edges', () => {
        const box = { left: 160, top: 180, width: 300, height: 20 };
        const selection = selectionFromRects(
            ' First\n second ',
            [box, box, { left: 80, top: 960, width: 80, height: 20 }],
            pages,
        )!;
        expect(selection.quote).toBe('First second');
        expect(selection.rects).toHaveLength(2);
        expect(selection.rects[0]).toEqual({ page: 1, x: 0.1, y: 0.1, width: 0.5, height: 0.025 });
        expect(selection.rects[1]).toEqual({ page: 2, x: 0, y: 0.025, width: 0.1, height: 0.025 });
    });
    it('produces the same stored anchor when the screen zoom changes', () => {
        const first = selectionFromRects('text', [{ left: 160, top: 180, width: 300, height: 20 }], pages.slice(0, 1));
        const second = selectionFromRects(
            'text',
            [{ left: 320, top: 360, width: 600, height: 40 }],
            [{ page: 1, left: 200, top: 200, width: 1200, height: 1600 }],
        );
        expect(second).toEqual(first);
    });
    it('merges word fragments on one line without joining separate columns', () => {
        const selection = selectionFromRects(
            'Three fragments',
            [
                { left: 160, top: 180, width: 30, height: 20 },
                { left: 194, top: 180, width: 40, height: 20 },
                { left: 500, top: 180, width: 40, height: 20 },
            ],
            pages,
        )!;
        expect(selection.rects).toHaveLength(2);
        expect(selection.rects[0].width).toBeCloseTo(74 / 600);
    });
    it('ignores empty selections, non-page content and zero-area boxes', () => {
        expect(selectionFromRects(' ', [], pages)).toBeNull();
        expect(
            selectionFromRects(
                'text',
                [
                    { left: 0, top: 0, width: 50, height: 10 },
                    { left: 100, top: 100, width: 0, height: 10 },
                ],
                pages,
            ),
        ).toBeNull();
    });
    it('rejects excessive selections instead of silently losing their context', () => {
        expect(() => selectionFromRects('a'.repeat(4001), [], pages)).toThrow('4,000');
        expect(() =>
            selectionFromRects(
                'text',
                Array.from({ length: 101 }, (_, index) => ({ left: 110, top: 110 + index * 2, width: 20, height: 1 })),
                pages,
            ),
        ).toThrow('too long');
    });
});

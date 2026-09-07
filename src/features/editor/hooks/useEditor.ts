'use client';

import { useState, useCallback, useEffect } from 'react';

/** Must match the sidebar's `w-64` and the header's `h-14`. */
const SIDEBAR_WIDTH = 256;
const HEADER_HEIGHT = 56;
const RESIZER_WIDTH = 6;

/** Neither pane may be squeezed below a workable size. */
const MIN_EDITOR_WIDTH = 420;
const MIN_PREVIEW_WIDTH = 320;
const MIN_FILE_TREE_HEIGHT = 120;
const MIN_OUTLINE_HEIGHT = 160;

/** The editor keeps slightly more room than the preview by default. */
const DEFAULT_PREVIEW_RATIO = 0.45;

const PREVIEW_WIDTH_KEY = 'kltn-editor-preview-width';

/** Width available to the editor + resizer + preview, excluding the sidebar. */
const availableWidth = () => window.innerWidth - SIDEBAR_WIDTH - RESIZER_WIDTH;

const clampPreviewWidth = (width: number) => {
    const available = availableWidth();
    // On a narrow window the minimums cannot all be satisfied; keeping the
    // preview at its floor is better than letting it collapse to nothing.
    const max = Math.max(MIN_PREVIEW_WIDTH, available - MIN_EDITOR_WIDTH);
    return Math.round(Math.min(Math.max(width, MIN_PREVIEW_WIDTH), max));
};

const clampFileTreeHeight = (height: number) => {
    const max = Math.max(MIN_FILE_TREE_HEIGHT, window.innerHeight - HEADER_HEIGHT - MIN_OUTLINE_HEIGHT);
    return Math.round(Math.min(Math.max(height, MIN_FILE_TREE_HEIGHT), max));
};

export function useEditorLayout() {
    /**
     * Measured lazily on the client. Safe for hydration because EditorMain
     * renders its loading skeleton — which does not read these values — until
     * the project has loaded, well after hydration.
     */
    const [previewWidth, setPreviewWidth] = useState(() => {
        if (typeof window === 'undefined') {
            return 640;
        }

        const stored = Number(window.localStorage.getItem(PREVIEW_WIDTH_KEY));
        const initial = Number.isFinite(stored) && stored > 0
            ? stored
            : Math.round(availableWidth() * DEFAULT_PREVIEW_RATIO);

        return clampPreviewWidth(initial);
    });

    const [isResizingX, setIsResizingX] = useState(false);
    const [fileTreeHeight, setFileTreeHeight] = useState(() =>
        typeof window === 'undefined' ? 300 : clampFileTreeHeight(300)
    );
    const [isResizingY, setIsResizingY] = useState(false);

    const startResizingX = useCallback(() => setIsResizingX(true), []);
    const startResizingY = useCallback(() => setIsResizingY(true), []);

    const resetPreviewWidth = useCallback(() => {
        const width = clampPreviewWidth(Math.round(availableWidth() * DEFAULT_PREVIEW_RATIO));
        setPreviewWidth(width);
        window.localStorage.removeItem(PREVIEW_WIDTH_KEY);
    }, []);

    // Keep both panes valid when the window itself changes size.
    useEffect(() => {
        const handleResize = () => {
            setPreviewWidth((current) => clampPreviewWidth(current));
            setFileTreeHeight((current) => clampFileTreeHeight(current));
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const handleMouseMove = (event: MouseEvent) => {
            if (isResizingX) {
                setPreviewWidth(clampPreviewWidth(window.innerWidth - event.clientX));
            }
            if (isResizingY) {
                setFileTreeHeight(clampFileTreeHeight(event.clientY - HEADER_HEIGHT));
            }
        };

        const handleMouseUp = () => {
            if (isResizingX) {
                // Persist only when the drag ends, not on every mouse move.
                setPreviewWidth((current) => {
                    window.localStorage.setItem(PREVIEW_WIDTH_KEY, String(current));
                    return current;
                });
            }

            setIsResizingX(false);
            setIsResizingY(false);
        };

        if (!isResizingX && !isResizingY) {
            return;
        }

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = isResizingX ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };
    }, [isResizingX, isResizingY]);

    /** Arrow-key resizing, so the split is reachable without a mouse. */
    const nudgePreviewWidth = useCallback((delta: number) => {
        setPreviewWidth((current) => {
            const next = clampPreviewWidth(current + delta);
            window.localStorage.setItem(PREVIEW_WIDTH_KEY, String(next));
            return next;
        });
    }, []);

    return {
        previewWidth,
        isResizingX,
        startResizingX,
        resetPreviewWidth,
        nudgePreviewWidth,
        fileTreeHeight,
        isResizingY,
        startResizingY,
    };
}

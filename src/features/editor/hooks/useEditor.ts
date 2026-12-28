'use client';

import { useState, useCallback, useEffect } from 'react';

const DEFAULT_SIDEBAR_WIDTH = 256;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 480;
/** Must match the header's `h-14`. */
const HEADER_HEIGHT = 56;
const RESIZER_WIDTH = 6;
/** Must match the `w-9` of the rail shown in place of a hidden sidebar. */
const SIDEBAR_RAIL_WIDTH = 36;

/** Neither pane may be squeezed below a workable size. */
const MIN_EDITOR_WIDTH = 420;
const MIN_PREVIEW_WIDTH = 320;
const MIN_FILE_TREE_HEIGHT = 120;
const MIN_OUTLINE_HEIGHT = 160;

/** The editor keeps slightly more room than the preview by default. */
const DEFAULT_PREVIEW_RATIO = 0.45;

const PREVIEW_WIDTH_KEY = 'kltn-editor-preview-width';
const SIDEBAR_WIDTH_KEY = 'kltn-editor-sidebar-width';
const SIDEBAR_HIDDEN_KEY = 'kltn-editor-sidebar-hidden';

/** Width available to the editor + preview, given what the sidebar or its rail takes. */
const availableWidth = (leftWidth: number) => window.innerWidth - leftWidth - RESIZER_WIDTH;

/** The sidebar gives way to the preview: it only takes room the editor can spare. */
const clampSidebarWidth = (width: number, previewWidth: number) => {
    const spare = window.innerWidth - previewWidth - 2 * RESIZER_WIDTH - MIN_EDITOR_WIDTH;
    const max = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, spare));
    return Math.round(Math.min(Math.max(width, MIN_SIDEBAR_WIDTH), max));
};

const clampPreviewWidth = (width: number, leftWidth: number) => {
    const available = availableWidth(leftWidth);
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
    const [isSidebarHidden, setIsSidebarHidden] = useState(() =>
        typeof window !== 'undefined' && window.localStorage.getItem(SIDEBAR_HIDDEN_KEY) === 'true'
    );
    const [sidebarWidth, setSidebarWidth] = useState(() => {
        if (typeof window === 'undefined') {
            return DEFAULT_SIDEBAR_WIDTH;
        }
        const stored = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
        return clampSidebarWidth(stored > 0 ? stored : DEFAULT_SIDEBAR_WIDTH, MIN_PREVIEW_WIDTH);
    });
    const [isResizingSidebar, setIsResizingSidebar] = useState(false);
    const leftWidth = isSidebarHidden ? SIDEBAR_RAIL_WIDTH : sidebarWidth + RESIZER_WIDTH;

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
            : Math.round(availableWidth(leftWidth) * DEFAULT_PREVIEW_RATIO);

        return clampPreviewWidth(initial, leftWidth);
    });

    const [isResizingX, setIsResizingX] = useState(false);
    const [fileTreeHeight, setFileTreeHeight] = useState(() =>
        typeof window === 'undefined' ? 300 : clampFileTreeHeight(300)
    );
    const [isResizingY, setIsResizingY] = useState(false);

    const startResizingX = useCallback(() => setIsResizingX(true), []);
    const startResizingSidebar = useCallback(() => setIsResizingSidebar(true), []);
    const startResizingY = useCallback(() => setIsResizingY(true), []);

    const resetPreviewWidth = useCallback(() => {
        const width = clampPreviewWidth(
            Math.round(availableWidth(leftWidth) * DEFAULT_PREVIEW_RATIO),
            leftWidth
        );
        setPreviewWidth(width);
        window.localStorage.removeItem(PREVIEW_WIDTH_KEY);
    }, [leftWidth]);

    const resetSidebarWidth = useCallback(() => {
        setSidebarWidth(clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH, previewWidth));
        window.localStorage.removeItem(SIDEBAR_WIDTH_KEY);
    }, [previewWidth]);

    const toggleSidebar = useCallback(() => {
        const hidden = !isSidebarHidden;
        setIsSidebarHidden(hidden);
        window.localStorage.setItem(SIDEBAR_HIDDEN_KEY, String(hidden));
        // The preview may have been widened into the room the sidebar needs back.
        if (!hidden) setPreviewWidth((current) => clampPreviewWidth(current, sidebarWidth + RESIZER_WIDTH));
    }, [isSidebarHidden, sidebarWidth]);

    // Keep both panes valid when the window itself changes size.
    useEffect(() => {
        const handleResize = () => {
            setSidebarWidth((current) => clampSidebarWidth(current, MIN_PREVIEW_WIDTH));
            setPreviewWidth((current) => clampPreviewWidth(current, leftWidth));
            setFileTreeHeight((current) => clampFileTreeHeight(current));
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [leftWidth]);

    useEffect(() => {
        const handleMouseMove = (event: MouseEvent) => {
            if (isResizingX) {
                setPreviewWidth(clampPreviewWidth(window.innerWidth - event.clientX, leftWidth));
            }
            if (isResizingSidebar) {
                setSidebarWidth(clampSidebarWidth(event.clientX, previewWidth));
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

            if (isResizingSidebar) {
                window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
            }

            setIsResizingX(false);
            setIsResizingSidebar(false);
            setIsResizingY(false);
        };

        if (!isResizingX && !isResizingY && !isResizingSidebar) {
            return;
        }

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = isResizingX || isResizingSidebar ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };
    }, [isResizingX, isResizingY, isResizingSidebar, previewWidth, sidebarWidth, leftWidth]);

    /** Arrow-key resizing, so the split is reachable without a mouse. */
    const nudgePreviewWidth = useCallback((delta: number) => {
        setPreviewWidth((current) => {
            const next = clampPreviewWidth(current + delta, leftWidth);
            window.localStorage.setItem(PREVIEW_WIDTH_KEY, String(next));
            return next;
        });
    }, [leftWidth]);

    const nudgeSidebarWidth = useCallback((delta: number) => {
        const next = clampSidebarWidth(sidebarWidth + delta, previewWidth);
        setSidebarWidth(next);
        window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(next));
    }, [previewWidth, sidebarWidth]);

    return {
        sidebarWidth,
        minSidebarWidth: MIN_SIDEBAR_WIDTH,
        maxSidebarWidth: MAX_SIDEBAR_WIDTH,
        isSidebarHidden,
        toggleSidebar,
        isResizingSidebar,
        startResizingSidebar,
        resetSidebarWidth,
        nudgeSidebarWidth,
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

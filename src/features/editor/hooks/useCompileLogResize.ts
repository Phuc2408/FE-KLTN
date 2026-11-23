'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const MIN_HEIGHT = 48; // The drag handle and the panel header remain visible.
const DEFAULT_HEIGHT = 208;
const MIN_EDITOR_HEIGHT = 160;

export function useCompileLogResize() {
    const panelRef = useRef<HTMLElement>(null);
    const dragRef = useRef<{ pointerId: number; y: number; height: number } | null>(null);
    const maxHeightRef = useRef(DEFAULT_HEIGHT);
    const expandedHeightRef = useRef(DEFAULT_HEIGHT);
    const [height, setHeight] = useState(DEFAULT_HEIGHT);
    const [maxHeight, setMaxHeight] = useState(DEFAULT_HEIGHT);
    const [isResizing, setIsResizing] = useState(false);

    const resize = useCallback((next: number) => {
        setHeight(Math.round(Math.min(maxHeightRef.current, Math.max(MIN_HEIGHT, next))));
    }, []);
    const resetHeight = useCallback(() => resize(DEFAULT_HEIGHT), [resize]);
    const stopResizing = useCallback(() => {
        dragRef.current = null;
        setIsResizing(false);
    }, []);

    useEffect(() => {
        const parent = panelRef.current?.parentElement;
        if (!parent) return;
        const measure = () => {
            const max = Math.max(MIN_HEIGHT, Math.floor(parent.clientHeight - MIN_EDITOR_HEIGHT));
            maxHeightRef.current = max;
            setMaxHeight(max);
            setHeight(current => Math.min(current, max));
        };
        const observer = new ResizeObserver(measure);
        observer.observe(parent);
        measure();
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!isResizing) return;
        const { cursor, userSelect } = document.body.style;
        document.body.style.cursor = 'row-resize';
        document.body.style.userSelect = 'none';
        window.addEventListener('blur', stopResizing);
        return () => {
            document.body.style.cursor = cursor;
            document.body.style.userSelect = userSelect;
            window.removeEventListener('blur', stopResizing);
        };
    }, [isResizing, stopResizing]);

    const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { pointerId: event.pointerId, y: event.clientY, height };
        setIsResizing(true);
    }, [height]);
    const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (drag?.pointerId === event.pointerId) resize(drag.height + drag.y - event.clientY);
    }, [resize]);
    const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
        const step = event.shiftKey ? 80 : 24;
        switch (event.key) {
            case 'ArrowUp': resize(height + step); break;
            case 'ArrowDown': resize(height - step); break;
            case 'Home': resize(MIN_HEIGHT); break;
            case 'End': resize(maxHeightRef.current); break;
            case 'Enter': resetHeight(); break;
            default: return;
        }
        event.preventDefault();
    }, [height, resize, resetHeight]);

    const collapsed = height === MIN_HEIGHT;
    const toggleCollapsed = () => {
        if (collapsed) resize(expandedHeightRef.current);
        else {
            expandedHeightRef.current = height;
            resize(MIN_HEIGHT);
        }
    };

    return {
        panelRef, height, maxHeight, minHeight: MIN_HEIGHT, isResizing, collapsed, toggleCollapsed,
        resizeHandlers: {
            onPointerDown, onPointerMove, onPointerUp: stopResizing, onPointerCancel: stopResizing,
            onLostPointerCapture: stopResizing, onDoubleClick: resetHeight, onKeyDown,
        },
    };
}

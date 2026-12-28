import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEditorLayout } from './useEditor';

describe('editor sidebar layout', () => {
    let root: Root;
    let layout: ReturnType<typeof useEditorLayout>;
    const Probe = () => {
        const current = useEditorLayout();
        useEffect(() => { layout = current; });
        return null;
    };
    const mount = async () => {
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(Probe)));
    };
    const mouse = (type: string, clientX = 0) =>
        act(async () => { window.dispatchEvent(new MouseEvent(type, { clientX })); });
    const drag = async (clientX: number) => {
        await act(async () => layout.startResizingSidebar());
        await mouse('mousemove', clientX);
        await mouse('mouseup');
    };

    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubGlobal('innerWidth', 1600);
        window.localStorage.clear();
        await mount();
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        vi.unstubAllGlobals();
    });

    it('follows the drag within limits, stops on release and remembers the width', async () => {
        await drag(340);
        expect(layout.sidebarWidth).toBe(340);
        await mouse('mousemove', 400);
        expect(layout.sidebarWidth).toBe(340);

        await act(async () => root.unmount());
        await mount();
        expect(layout.sidebarWidth).toBe(340);

        await drag(10);
        expect(layout.sidebarWidth).toBe(200);
        await act(async () => layout.resetSidebarWidth());
        expect(layout.sidebarWidth).toBe(256);
    });

    it('leaves the editor its minimum width, also when a hidden sidebar comes back', async () => {
        const editorWidth = () =>
            1600 - layout.previewWidth - 6 - (layout.isSidebarHidden ? 36 : layout.sidebarWidth + 6);

        await act(async () => layout.toggleSidebar());
        expect(layout.isSidebarHidden).toBe(true);
        await act(async () => layout.nudgePreviewWidth(2000));
        expect(editorWidth()).toBe(420);

        await act(async () => layout.toggleSidebar());
        expect(layout.isSidebarHidden).toBe(false);
        expect(editorWidth()).toBe(420);
        await drag(480);
        expect(editorWidth()).toBe(420);
    });

    it('remembers that the sidebar is hidden', async () => {
        await act(async () => layout.toggleSidebar());
        await act(async () => root.unmount());
        await mount();
        expect(layout.isSidebarHidden).toBe(true);
    });
});

import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { editorService } from '../services/editor.service';
import { useProject } from './useProject';

vi.mock('../services/editor.service', () => ({
    editorService: { getProject: vi.fn(), getProjectTree: vi.fn(), getFileContent: vi.fn() },
}));

describe('useProject', () => {
    let container: HTMLDivElement;
    let root: Root;
    let latest: ReturnType<typeof useProject>;
    const loadingStates: boolean[] = [];

    function Harness() {
        const value = useProject('project-1');
        useEffect(() => {
            latest = value;
            loadingStates.push(value.loading);
        });
        return null;
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.mocked(editorService.getProject).mockResolvedValue({ title: 'Thesis', mainNodeId: 'main' } as never);
        vi.mocked(editorService.getProjectTree).mockResolvedValue({
            nodes: [{ id: 'main', name: 'main.tex', type: 'file', parentId: 'root' }],
        } as never);
        vi.mocked(editorService.getFileContent).mockResolvedValue({ nodeId: 'main', content: '' } as never);
        loadingStates.length = 0;
        container = document.createElement('div');
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        vi.unstubAllGlobals();
    });

    it('shows loading for the first load only, not for a refresh', async () => {
        await act(async () => root.render(createElement(Harness)));
        expect(latest.loading).toBe(false);
        expect(latest.fileTree).toHaveLength(1);

        loadingStates.length = 0;
        vi.mocked(editorService.getProjectTree).mockResolvedValue({
            nodes: [
                { id: 'main', name: 'main.tex', type: 'file', parentId: 'root' },
                { id: 'chart', name: 'chart.png', type: 'asset', parentId: 'root' },
            ],
        } as never);
        await act(async () => {
            await latest.refreshProject();
        });

        expect(latest.fileTree).toHaveLength(2);
        // The editor stays mounted through the refresh.
        expect(loadingStates).not.toContain(true);
    });
});

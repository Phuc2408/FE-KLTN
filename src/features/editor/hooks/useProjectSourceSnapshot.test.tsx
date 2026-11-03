import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectNode } from '../types/editor.type';
import { useProjectSourceSnapshot } from './useProjectSourceSnapshot';

describe('whole-document result freshness', () => {
    let root: Root;
    let snapshot: string;
    const nodes: ProjectNode[] = [{ id: 'main', name: 'main.tex', type: 'file', parentId: '' }];
    function Harness({ nodeId, code, tree = nodes }: { nodeId: string | null; code: string; tree?: ProjectNode[] }) {
        const value = useProjectSourceSnapshot('project', tree, 'main', nodeId, code);
        useEffect(() => { snapshot = value; });
        return null;
    }
    const render = (nodeId: string | null, code: string, tree = nodes) => act(async () => {
        root.render(createElement(Harness, { nodeId, code, tree }));
    });
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        root = createRoot(document.createElement('div'));
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        vi.unstubAllGlobals();
    });

    it('allows reading another chapter without invalidating the PDF result', async () => {
        await render('main', 'main source');
        const original = snapshot;
        await render(null, 'old content while loading');
        await render('chapter', 'chapter source');
        await render('main', 'main source');
        expect(snapshot).toBe(original);
        await render('chapter', 'changed chapter source');
        expect(snapshot).not.toBe(original);
    });

    it('invalidates results after changing the project file structure', async () => {
        await render('main', 'main source');
        const original = snapshot;
        await render('main', 'main source', [{ ...nodes[0], name: 'renamed.tex' }]);
        expect(snapshot).not.toBe(original);
    });
});

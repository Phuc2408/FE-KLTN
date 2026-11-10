import { describe, expect, it } from 'vitest';
import type { ProjectNode } from '../types/editor.type';
import { getNodePath } from './buildFileTree';

const nodes: ProjectNode[] = [
    { id: 'root', name: 'Thesis', type: 'project', parentId: '' },
    { id: 'images', name: 'images', type: 'folder', parentId: 'root' },
    { id: 'sub', name: 'Kết quả', type: 'folder', parentId: 'images' },
    { id: 'chart', name: 'chart.png', type: 'asset', parentId: 'sub' },
    { id: 'main', name: 'main.tex', type: 'file', parentId: 'root' },
];

describe('getNodePath', () => {
    it('joins folder names from the project root, without the root', () => {
        expect(getNodePath(nodes, 'chart')).toBe('images/Kết quả/chart.png');
        expect(getNodePath(nodes, 'main')).toBe('main.tex');
        expect(getNodePath(nodes, 'images')).toBe('images');
    });

    it('has no path for the root or an unknown node', () => {
        expect(getNodePath(nodes, 'root')).toBeNull();
        expect(getNodePath(nodes, 'missing')).toBeNull();
    });
});

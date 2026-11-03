import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiService } from '../services/ai.service';
import { detectionFixture } from '../__tests__/fixture';
import { useAiDetector } from './useAiDetector';

vi.mock('../services/ai.service', () => ({ aiService: { detect: vi.fn(), detectFile: vi.fn() } }));

describe('AI scan lifecycle', () => {
    let container: HTMLDivElement;
    let root: Root;
    let latest: ReturnType<typeof useAiDetector>;
    function Harness({ nodeId, source }: { nodeId: string; source: string }) {
        const value = useAiDetector('project-1', nodeId, source);
        useEffect(() => { latest = value; });
        return null;
    }
    const render = (nodeId = 'node-1', source = 'original') => act(async () => {
        root.render(createElement(Harness, { nodeId, source }));
    });
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        vi.unstubAllGlobals();
    });

    it('aborts a scan and discards its result when the active file changes', async () => {
        let resolve!: (value: ReturnType<typeof detectionFixture>) => void;
        vi.mocked(aiService.detect).mockReturnValue(new Promise((done) => { resolve = done; }));
        await render();
        await act(async () => { void latest.scan('original', { nodeId: 'node-1' }); });
        const signal = vi.mocked(aiService.detect).mock.calls[0][1]!;
        expect(latest.isScanning).toBe(true);
        await render('node-2');
        expect(signal.aborted).toBe(true);
        await act(async () => resolve(detectionFixture()));
        expect(latest.result).toBeNull();
        expect(latest.isScanning).toBe(false);
    });

    it('keeps newer results when an older request completes later', async () => {
        const completions: Array<(value: ReturnType<typeof detectionFixture>) => void> = [];
        vi.mocked(aiService.detect).mockImplementation(() => new Promise((done) => completions.push(done)));
        await render();
        await act(async () => { void latest.scan('first'); });
        await act(async () => { void latest.scan('second'); });
        await act(async () => completions[1]({ ...detectionFixture(), model: 'second' }));
        await act(async () => completions[0]({ ...detectionFixture(), model: 'first' }));
        expect(latest.result?.model).toBe('second');
    });

    it('marks editor results stale after edits and lets cancel discard a pending result', async () => {
        vi.mocked(aiService.detect).mockResolvedValue(detectionFixture());
        await render();
        await act(async () => { await latest.scan('original', { sourceSnapshot: 'original', isSelection: true }); });
        expect(latest.scannedSelection).toBe(true);
        expect(latest.isStale).toBe(false);
        await render('node-1', 'changed');
        expect(latest.isStale).toBe(true);
        let resolve!: (value: ReturnType<typeof detectionFixture>) => void;
        vi.mocked(aiService.detect).mockReturnValue(new Promise((done) => { resolve = done; }));
        await act(async () => { void latest.scan('pending'); });
        await act(async () => latest.reset());
        await act(async () => resolve(detectionFixture()));
        expect(latest.result).toBeNull();
        expect(latest.isScanning).toBe(false);
    });
});

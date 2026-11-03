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

    it('waits for a newly compiled PDF, then uploads its bytes instead of main.tex', async () => {
        let finishCompile!: (url: string) => void;
        const prepare = vi.fn(() => new Promise<string>((resolve) => { finishCompile = resolve; }));
        const pdf = new Blob(['%PDF-1.7 full document'], { type: 'application/pdf' });
        const fetchPdf = vi.fn().mockResolvedValue({ ok: true, blob: async () => pdf });
        vi.stubGlobal('fetch', fetchPdf);
        vi.mocked(aiService.detectFile).mockResolvedValue(detectionFixture());
        await render();
        let pending!: Promise<void>;
        await act(async () => { pending = latest.scanCompiledDocument(prepare, 'thesis.pdf'); });
        expect(latest.phase).toBe('preparing');
        expect(fetchPdf).not.toHaveBeenCalled();
        expect(aiService.detectFile).not.toHaveBeenCalled();
        await act(async () => { finishCompile('blob:new-pdf'); await pending; });
        expect(fetchPdf).toHaveBeenCalledWith('blob:new-pdf', { signal: expect.any(AbortSignal) });
        const [file, scope] = vi.mocked(aiService.detectFile).mock.calls[0];
        expect(file.name).toBe('thesis.pdf');
        expect(file.size).toBe(pdf.size);
        expect(file.type).toBe('application/pdf');
        expect(scope).toEqual({ projectId: 'project-1' });
        expect(aiService.detect).not.toHaveBeenCalled();
        expect(latest.scannedDocument).toBe(true);
        expect(latest.phase).toBeNull();
    });

    it('does not upload an old PDF when saving or compiling fails', async () => {
        const fetchPdf = vi.fn();
        vi.stubGlobal('fetch', fetchPdf);
        await render();
        await act(async () => {
            await latest.scanCompiledDocument(async () => { throw new Error('compile failed'); }, 'thesis.pdf');
        });
        expect(latest.error).toBe('compile failed');
        expect(fetchPdf).not.toHaveBeenCalled();
        expect(aiService.detectFile).not.toHaveBeenCalled();
    });

    it('does not start inference if cancelled while preparing the PDF', async () => {
        let finishCompile!: (url: string) => void;
        const fetchPdf = vi.fn();
        vi.stubGlobal('fetch', fetchPdf);
        await render();
        let pending!: Promise<void>;
        await act(async () => {
            pending = latest.scanCompiledDocument(() => new Promise((resolve) => { finishCompile = resolve; }), 'thesis.pdf');
        });
        await act(async () => latest.reset());
        await act(async () => { finishCompile('blob:finished-after-cancel'); await pending; });
        expect(fetchPdf).not.toHaveBeenCalled();
        expect(aiService.detectFile).not.toHaveBeenCalled();
        expect(latest.result).toBeNull();
    });
});

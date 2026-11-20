import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { editorService } from '../services/editor.service';
import type { CompileJobResponse } from '../types/editor.type';
import { useCompiler } from './useCompiler';

vi.mock('../services/editor.service', () => ({ editorService: {
    compileProject: vi.fn(), getCompileJob: vi.fn(), getPdfPreviewResource: vi.fn(),
} }));

const job = (status: CompileJobResponse['status'], extra = {}): CompileJobResponse => ({
    jobId: 'job-1', projectId: 'project-1', status,
    createdAt: '2026-11-03T00:00:00Z', updatedAt: '2026-11-03T00:00:00Z', ...extra,
});

describe('compile job monitoring', () => {
    let root: Root;
    let latest: ReturnType<typeof useCompiler>;
    function Harness() {
        const value = useCompiler('project-1', 'main-1', null);
        useEffect(() => { latest = value; });
        return null;
    }
    beforeEach(async () => {
        vi.useFakeTimers();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.mocked(editorService.compileProject).mockResolvedValue({ jobId: 'job-1', status: 'Queued' });
        vi.mocked(editorService.getPdfPreviewResource).mockResolvedValue({ url: 'blob:pdf', revoke: false });
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(Harness)));
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        await act(async () => vi.runOnlyPendingTimersAsync());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('keeps waiting past 45 seconds and presents the completed PDF without submitting another job', async () => {
        vi.mocked(editorService.getCompileJob).mockImplementation(async () =>
            job(Date.now() - started >= 70000 ? 'succeeded' : 'running', { log: 'Output written; tiếng Việt' }));
        const started = Date.now();
        await act(async () => { void latest.handleCompile(); });
        await act(async () => vi.advanceTimersByTimeAsync(46000));
        expect(latest.isCompiling).toBe(true);
        expect(latest.status).toBe('compiling');
        expect(latest.rawLog).not.toContain('45 seconds');
        await act(async () => vi.advanceTimersByTimeAsync(25000));
        expect(latest.status).toBe('success');
        expect(latest.pdfUrl).toBe('blob:pdf');
        expect(latest.rawLog).toContain('tiếng Việt');
        expect(editorService.compileProject).toHaveBeenCalledOnce();
    });

    it('reports the actual worker timeout after a queued/running period', async () => {
        const started = Date.now();
        vi.mocked(editorService.getCompileJob).mockImplementation(async () =>
            Date.now() - started < 120000 ? job('running') : job('failed', {
                errorCode: 'COMPILE_TIMEOUT', log: 'Compilation took longer than 2m0s.',
            }));
        await act(async () => { void latest.handleCompile(); });
        await act(async () => vi.advanceTimersByTimeAsync(121000));
        expect(latest.status).toBe('error');
        expect(latest.rawLog).toContain('2m0s');
        expect(latest.isCompiling).toBe(false);
    });

    it('stops polling when the editor unmounts', async () => {
        vi.mocked(editorService.getCompileJob).mockResolvedValue(job('running'));
        await act(async () => { void latest.handleCompile(); });
        const calls = vi.mocked(editorService.getCompileJob).mock.calls.length;
        await act(async () => root.unmount());
        await act(async () => vi.advanceTimersByTimeAsync(10000));
        expect(editorService.getCompileJob).toHaveBeenCalledTimes(calls);
    });

    it('returns only the PDF produced by the requested successful job', async () => {
        vi.mocked(editorService.getCompileJob).mockResolvedValue(job('succeeded', { pdfUrl: '/new-job/pdf' }));
        let url: string | null = null;
        await act(async () => { url = await latest.compilePdf(); });
        expect(url).toBe('blob:pdf');
        expect(editorService.getPdfPreviewResource).toHaveBeenCalledWith('/new-job/pdf');
        vi.mocked(editorService.getCompileJob).mockResolvedValue(job('failed'));
        await act(async () => { url = await latest.compilePdf(); });
        expect(url).toBeNull();
        expect(latest.pdfUrl).toBe('blob:pdf');
        expect(editorService.getPdfPreviewResource).toHaveBeenCalledOnce();
    });
});

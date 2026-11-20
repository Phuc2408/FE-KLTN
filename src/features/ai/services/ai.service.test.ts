import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clientApi } from '@/lib/api-instance';
import { detectionFixture } from '../__tests__/fixture';
import { aiService } from './ai.service';

vi.mock('@/lib/api-instance', () => ({ clientApi: { post: vi.fn() } }));

describe('AI gateway client', () => {
    beforeEach(() => vi.mocked(clientApi.post).mockResolvedValue({ success: true, message: 'OK', data: detectionFixture() }));

    it('sends source format, scope, cancellation and a longer AI-specific timeout', async () => {
        const signal = new AbortController().signal;
        const payload = { text: '\\textbf{Paper}', sourceFormat: 'latex' as const, projectId: 'p1', nodeId: 'n1' };
        const result = await aiService.detect(payload, signal);
        expect(clientApi.post).toHaveBeenCalledWith('/ai/detect', payload, { timeout: 125000, signal });
        expect(result.estimation.pihat_clipped).toBe(0.72);
        expect(result.decision.flag).toBe(false);
    });

    it('uploads a real File as multipart without overriding its boundary or attaching an unrelated node', async () => {
        const file = new File(['test content'], 'paper.txt', { type: 'text/plain' });
        await aiService.detectFile(file, { projectId: 'p1' });
        const [path, body, config] = vi.mocked(clientApi.post).mock.calls[0];
        expect(path).toBe('/ai/detect-file');
        expect(body).toBeInstanceOf(FormData);
        expect((body as FormData).get('file')).toBe(file);
        expect((body as FormData).get('projectId')).toBe('p1');
        expect((body as FormData).has('nodeId')).toBe(false);
        expect(config?.headers).toBeUndefined();
    });

    it('rejects an unsupported upload before making a request', async () => {
        await expect(aiService.detectFile(new File(['x'], 'paper.exe'))).rejects.toThrow('TXT');
        expect(clientApi.post).not.toHaveBeenCalled();
    });

    it('rejects the legacy mock DTO rather than rendering it as a detector result', async () => {
        vi.mocked(clientApi.post).mockResolvedValue({ success: true, message: 'OK', data: { overallScore: 70, sentences: [] } });
        await expect(aiService.detect({ text: 'test' })).rejects.toThrow('does not match');
    });
});

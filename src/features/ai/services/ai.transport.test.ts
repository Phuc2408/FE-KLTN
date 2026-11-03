import axios, { type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectionFixture } from '../__tests__/fixture';
import type { AiDetectionResult } from '../types/ai.type';
import type { IBackendRes } from '@/types/base.type';

describe('AI transport mode', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('uses the real network for both detector routes outside full mock mode', async () => {
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'false');
        const network = vi.fn(async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
            data: { success: true, message: 'OK', data: detectionFixture() } } as AxiosResponse));
        vi.spyOn(axios, 'getAdapter').mockReturnValue(network);
        const { createApi } = await import('@/lib/http');
        const api = createApi({ baseURL: 'http://gateway/api', getToken: () => 'test-access-token' });
        await api.post('/ai/detect', { text: 'private text', sourceFormat: 'latex' });
        await api.post('/ai/detect-file', new FormData());
        expect(network).toHaveBeenCalledTimes(2);
        expect(network.mock.calls.map(([config]) => config.url)).toEqual(['/ai/detect', '/ai/detect-file']);
        expect(network.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer test-access-token');
    });

    it('keeps explicit mock mode contract-compatible and clearly marked', async () => {
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'true');
        const { createApi } = await import('@/lib/http');
        const api = createApi({ baseURL: '/api' });
        const text = Array.from({ length: 180 }, (_, i) => `word${i}`).join(' ');
        const result = await api.post<unknown, IBackendRes<AiDetectionResult>>('/ai/detect', { text });
        expect(result.data?.offsetEncoding).toBe('utf-16');
        expect(result.data?.warnings[0]).toContain('MOCK');
        expect(result.data?.estimation.interval_clipped).toHaveLength(2);
        const form = new FormData();
        form.append('file', new File([text], 'paper.txt'));
        const upload = await api.post<unknown, IBackendRes<AiDetectionResult>>('/ai/detect-file', form);
        expect(upload.data?.input).toEqual({ format: 'txt', filename: 'paper.txt' });
        await expect(api.post('/ai/detect', { text: 'short' })).rejects.toMatchObject({ code: 'AI_TEXT_LENGTH_INVALID' });
    });
});

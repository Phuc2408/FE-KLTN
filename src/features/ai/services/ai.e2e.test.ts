// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/** Opt-in test against a running gateway + real detector; never started by unit CI. */
const gateway = process.env.AI_E2E_GATEWAY_URL;
const accessToken = process.env.AI_E2E_ACCESS_TOKEN;
const sentence = 'We examine the behavior of distributed systems under changing workloads and compare the measured latency against a fixed baseline using repeated trials with independent samples from several experimental settings.';
const text = Array.from({ length: 8 }, () => sentence + ' ' + sentence).join('\n\n');

describe.runIf(Boolean(gateway && accessToken))('live gateway → AI detector', () => {
    let service: typeof import('./ai.service').aiService;
    beforeAll(async () => {
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'false');
        vi.stubEnv('NEXT_PUBLIC_API_URL', gateway!);
        const { clientApi } = await import('@/lib/api-instance');
        clientApi.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        ({ aiService: service } = await import('./ai.service'));
    });
    afterAll(() => vi.unstubAllEnvs());

    it('analyzes actual LaTeX through the FE client and keeps all statistical branches', async () => {
        const result = await service.detect({ text: `\\documentclass{article}\\begin{document}${text}\\end{document}`, sourceFormat: 'latex' });
        expect(result.input.format).toBe('latex');
        expect(result.n_units).toBeGreaterThanOrEqual(5);
        expect(result.units).toHaveLength(result.n_units);
        expect(result.estimation.interval_clipped).toHaveLength(2);
        expect(result.decision.alpha).toBe(0.01);
        expect(result.warnings.length).toBeGreaterThan(0);
        expect(result.model).not.toBe('mock-fixture');
        expect(result.text).not.toContain('\\begin');
    }, 120000);

    it('sends multipart TXT bytes through the FE client and gateway', async () => {
        const result = await service.detectFile(new File([text], 'paper.txt', { type: 'text/plain' }));
        expect(result.input).toEqual({ format: 'txt', filename: 'paper.txt' });
        expect(result.offsetEncoding).toBe('utf-16');
        expect(result.n_units).toBeGreaterThanOrEqual(5);
    }, 120000);

    it('sends a text-based PDF through the same multipart path', async () => {
        const content = `BT /F1 9 Tf 20 750 Td (${text.replace(/\n/g, ' ')}) Tj ET`;
        const objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
            `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];
        let pdf = '%PDF-1.4\n';
        const offsets = [0];
        objects.forEach((object, index) => {
            offsets.push(Buffer.byteLength(pdf));
            pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
        });
        const xref = Buffer.byteLength(pdf);
        pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
        const result = await service.detectFile(new File([pdf], 'paper.pdf', { type: 'application/pdf' }));
        expect(result.input).toEqual({ format: 'pdf', filename: 'paper.pdf' });
        expect(result.n_units).toBeGreaterThanOrEqual(5);
        expect(result.warnings.some((warning) => warning.includes('PDF'))).toBe(true);
    }, 120000);
});

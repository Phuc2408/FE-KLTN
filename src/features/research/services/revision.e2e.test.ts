// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RevisionJob } from '../types/academic.type';
import { chunkProse, extractProse, isSafeSlice, toSourceRange } from '../utils/latexProse';

/** Opt-in test against a running gateway + the real revision service; never started by unit CI. */
const gateway = process.env.REVISION_E2E_GATEWAY_URL;
const accessToken = process.env.REVISION_E2E_ACCESS_TOKEN;

const SOURCE = String.raw`\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section{Introduction}
In this paper we basically try to show that our method is way better than the old ones.
We did a lot of experiments and the results are pretty good, as reported in \cite{smith2020}.
The proposed model probably works better on long documents, but most of the gains come from the retrieval step.
\begin{equation}
  L = \sum_i (y_i - \hat{y}_i)^2 .
\end{equation}
It is worth noting that the thing we found is that the accuracy goes up when we add more data to the training set.
\end{document}`;

describe.runIf(Boolean(gateway && accessToken))('live gateway → academic revision', () => {
    let service: typeof import('./revision.service').revisionService;
    beforeAll(async () => {
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'false');
        vi.stubEnv('NEXT_PUBLIC_API_URL', gateway!);
        const { clientApi } = await import('@/lib/api-instance');
        clientApi.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        ({ revisionService: service } = await import('./revision.service'));
    });
    afterAll(() => vi.unstubAllEnvs());

    it('reviews the prose of a LaTeX file, maps every result to the source and regenerates one', async () => {
        const [chunk] = chunkProse(extractProse(SOURCE));
        expect(chunk.text).not.toContain('\\section');
        expect(chunk.text).not.toContain('\\sum');
        const created = await service.create(chunk.text);
        let job: RevisionJob;
        for (;;) {
            job = await service.get(created.id);
            if (job.status !== 'queued' && job.status !== 'running') break;
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        expect(job.status).toBe('done');
        expect(job.results).toHaveLength(created.total);
        const proposed = job.results.filter((r) => r.status === 'proposed');
        expect(proposed.length).toBeGreaterThan(0);
        for (const result of job.results) {
            const range = toSourceRange(chunk, result.start, result.end);
            expect(range && SOURCE.slice(range.start, range.end)).toBe(result.text);
        }
        for (const r of proposed) expect(isSafeSlice(r.proposal!)).toBe(true);
        expect(proposed.some((r) => r.text.includes('\\cite{smith2020}') && !r.proposal!.includes('\\cite{smith2020}'))).toBe(false);

        const first = proposed[0];
        const range = toSourceRange(chunk, first.start, first.end)!;
        const again = await service.regenerate({ text: first.text, paragraph: range.paragraph.text, avoid: [first.proposal!] });
        expect(['proposed', 'no_alternative']).toContain(again.status);
        if (again.status === 'proposed') expect(again.proposal).not.toBe(first.proposal);
        console.info(JSON.stringify({ sentences: job.total, proposed: proposed.length,
            first: { text: first.text, proposal: first.proposal, regenerated: again.proposal } }, null, 1));
    }, 300000);
});

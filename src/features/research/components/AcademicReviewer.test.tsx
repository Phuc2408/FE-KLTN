import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { itemsOf, useAcademicReview } from '../hooks/useAcademicReview';
import { chunkProse, extractProse } from '../utils/latexProse';
import { revisionService } from '../services/revision.service';
import type { RevisionJob } from '../types/academic.type';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import AcademicReviewer from './AcademicReviewer';

vi.mock('../services/revision.service', async (importOriginal) => {
    const original = await importOriginal<typeof import('../services/revision.service')>();
    return {
        ...original,
        revisionService: { create: vi.fn(), get: vi.fn(), cancel: vi.fn(), regenerate: vi.fn(), feedback: vi.fn() },
    };
});

const FIRST = 'In this paper we basically try to show that our method is way better.';
const SECOND = 'The results is good for all of the data we have used here.';
const PROPOSAL = 'In this paper, we aim to demonstrate that our method is significantly better.';
const SOURCE = `\\documentclass{article}\n\\begin{document}\n\\section{Intro}\n${FIRST} ${SECOND}\n\\end{document}\n`;

const job = (): RevisionJob => ({
    id: 'job.sig', status: 'done', error: null, total: 2, completed: 2,
    results: [
        { index: 0, paragraph_index: 0, text: FIRST, start: 0, end: FIRST.length, status: 'proposed', proposal: PROPOSAL,
            proposal_id: 'p1', p_revise: 0.86, flagged: true, reason: 'accepted', checks: { nli_forward: 0.99, nli_backward: 0.99,
                accepted: true, failed_rules: [], warnings: ['certainty_strengthening'] },
            diff: [['equal', 'In this'], ['del', 'paper we basically try to show'], ['ins', 'paper, we aim to demonstrate'],
                ['equal', 'that our method is'], ['del', 'way'], ['ins', 'significantly'], ['equal', 'better.']] },
        { index: 1, paragraph_index: 0, text: SECOND, start: FIRST.length + 1, end: FIRST.length + 1 + SECOND.length,
            status: 'rejected', proposal: null, proposal_id: null, p_revise: 0.7, flagged: true, reason: 'nli_fail_no_rounds_left',
            checks: null, diff: null },
    ],
});

describe('Academic reviewer', () => {
    let container: HTMLDivElement;
    let root: Root;
    let source: string;
    const apply = vi.fn((original: string, replacement: string) => {
        if (!source.includes(original)) return false;
        source = source.replace(original, replacement);
        return true;
    });

    function Harness() {
        const review = useAcademicReview(() => source, apply);
        return createElement(AcademicReviewer, { review });
    }

    const click = async (label: string, index = 0) => {
        const button = [...container.querySelectorAll('button')].filter((b) => b.textContent?.includes(label))[index];
        expect(button, label).toBeTruthy();
        await act(async () => button!.click());
    };

    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        source = SOURCE;
        vi.mocked(revisionService.create).mockResolvedValue({ id: 'job.sig', status: 'queued', total: 2 });
        vi.mocked(revisionService.get).mockResolvedValue(job());
        vi.mocked(revisionService.feedback).mockResolvedValue();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => root.render(createElement(Harness)));
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        useAcademicMarksStore.getState().setMode('cards');
        vi.unstubAllGlobals();
    });

    it('sends only the prose and shows each suggestion at its line with the changes marked', async () => {
        expect(container.textContent).toContain('No style review yet');
        await click('Analyze');
        expect(revisionService.create).toHaveBeenCalledWith(`${FIRST} ${SECOND}`);
        expect(container.textContent).toContain('line 4');
        expect(container.querySelector('del')?.textContent).toBe('paper we basically try to show');
        expect([...container.querySelectorAll('ins')].map((n) => n.textContent)).toEqual(['paper, we aim to demonstrate', 'significantly']);
        expect(container.textContent).toContain('May make a stronger claim than the original');
        expect(container.textContent).toContain('model has no rewrite that keeps your meaning');
        expect(source).toBe(SOURCE);                                       // nothing changes before the writer accepts
    });

    it('applies an accepted suggestion, records feedback and can undo it', async () => {
        await click('Analyze');
        await click('Accept');
        expect(apply).toHaveBeenCalledWith(FIRST, PROPOSAL);
        expect(source).toContain(PROPOSAL);
        expect(revisionService.feedback).toHaveBeenCalledWith({ proposal_id: 'p1', action: 'accepted', p_revise: 0.86, flagged: true });
        await click('Applied');
        expect(container.textContent).toContain('Applied to the paper');
        await click('Undo');
        expect(source).toBe(SOURCE);
    });

    it('regenerates a suggestion for a flagged sentence and lets the writer move between suggestions', async () => {
        vi.mocked(revisionService.regenerate).mockResolvedValue({ text: SECOND, status: 'proposed', proposal: 'The results are good for all the data used here.',
            proposal_id: 'p2', diff: [['equal', 'The results'], ['del', 'is'], ['ins', 'are'], ['equal', 'good for all the data used here.']], checks: null });
        await click('Analyze');
        await click('Get a suggestion');
        expect(revisionService.regenerate).toHaveBeenCalledWith({ text: SECOND, paragraph: `${FIRST} ${SECOND}`, avoid: [] });
        expect(container.textContent).toContain('The results are good for all the data used here.');

        vi.mocked(revisionService.regenerate).mockResolvedValue({ text: FIRST, status: 'no_alternative', proposal: null,
            proposal_id: null, diff: null, checks: null });
        await click('Another suggestion');
        expect(revisionService.regenerate).toHaveBeenLastCalledWith({ text: FIRST, paragraph: `${FIRST} ${SECOND}`, avoid: [PROPOSAL] });
        expect(container.textContent).toContain('No other safe suggestion was found');
    });

    it('dismisses a suggestion without touching the source', async () => {
        await click('Analyze');
        await click('Skip');
        expect(revisionService.feedback).toHaveBeenCalledWith({ proposal_id: 'p1', action: 'rejected', p_revise: 0.86, flagged: true });
        expect(source).toBe(SOURCE);
        await click('Dismissed');
        await click('Restore');
        await click('To review');
        expect(container.querySelectorAll('li[aria-label^="Suggestion for line"]')).toHaveLength(2);
    });

    it('explains a service outage', async () => {
        vi.mocked(revisionService.create).mockRejectedValue({ success: false, code: 'DEPENDENCY_UNAVAILABLE', message: 'x' });
        await click('Analyze');
        expect(container.textContent).toContain('The academic style service is not ready');
    });

    it('never replaces the line break that the service keeps at the end of a sentence', () => {
        const text = 'In this paper we basically try to show that our method is way better.\nWe did many experiments on three datasets here.';
        const src = `\\begin{document}\n${text}\n\\end{document}`;
        const [chunk] = chunkProse(extractProse(src));
        const sentence = 'In this paper we basically try to show that our method is way better.\n';
        const [item] = itemsOf(src, chunk, 0, [{ ...job().results[0], text: sentence, start: 0, end: sentence.length,
            proposal: `${PROPOSAL}\n` }]);
        expect(item.original).toBe('In this paper we basically try to show that our method is way better.');
        expect(item.options[0].proposal).toBe(PROPOSAL);
        expect(item.line).toBe(2);
    });

    it('publishes the open sentences for the editor and reveals the one the writer clicks', async () => {
        await click('Analyze');
        const marks = useAcademicMarksStore.getState();
        expect(marks.marks.map((m) => [m.key, m.text, m.line])).toEqual([['0:0', FIRST, 4], ['0:1', SECOND, 4]]);
        expect(marks.openKeys).toEqual(['0:0', '0:1']);
        expect(SOURCE.slice(marks.marks[0].from, marks.marks[0].to)).toBe(FIRST);

        await click('Original');
        expect(useAcademicMarksStore.getState().reveal?.key).toBe('0:0');
        expect(container.querySelector('#academic-card-0\\:0')?.getAttribute('aria-current')).toBe('true');

        await click('Accept');
        expect(useAcademicMarksStore.getState().openKeys).toEqual(['0:1']);
    });

    it('finds the sentence from a click anywhere on its card, also once accepted', async () => {
        const reveal = () => useAcademicMarksStore.getState().reveal?.key;
        await click('Analyze');
        await act(async () => container.querySelector<HTMLElement>('#academic-card-0\\:1')!.click());
        expect(reveal()).toBe('0:1');

        await click('Accept');
        expect(reveal()).toBe('0:1');                                      // a button keeps its own meaning
        expect(useAcademicMarksStore.getState().marks[0].text).toBe(PROPOSAL);
        await click('Applied');
        await act(async () => [...container.querySelectorAll('li')].find((row) => row.textContent?.includes(PROPOSAL))!.click());
        expect(reveal()).toBe('0:0');
    });

    it('scrolls to the card of a sentence clicked in the editor', async () => {
        const scroll = vi.fn();
        Element.prototype.scrollIntoView = scroll;
        await click('Analyze');
        await click('Skip');
        await click('Dismissed');
        await act(async () => useAcademicMarksStore.getState().pickMark('0:1'));
        await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
        expect(container.querySelector('[role=tab][aria-selected=true]')?.textContent).toContain('To review');
        expect(scroll).toHaveBeenCalled();
        expect(container.querySelector('#academic-card-0\\:1')?.getAttribute('aria-current')).toBe('true');
    });

    it('in the inline view gives the editor each suggestion and takes the writer\'s choice from there', async () => {
        await click('Analyze');
        await click('Inline');
        const marks = useAcademicMarksStore.getState();
        expect(marks.mode).toBe('inline');
        expect(marks.details['0:0']).toMatchObject({
            original: FIRST, diff: job().results[0].diff, position: null, canRegenerate: true,
            hints: ['May make a stronger claim than the original'],
        });
        expect(marks.details['0:1'].diff).toBeNull();
        expect(container.querySelector('[role=radio][aria-checked=true]')?.textContent).toContain('Inline');
        const buttons = [...container.querySelectorAll('button')].map((button) => button.textContent ?? '');
        expect(buttons.some((label) => label.includes('Accept'))).toBe(false);  // the buttons are in the editor now

        await click('Next sentence');
        expect(useAcademicMarksStore.getState().reveal?.key).toBe('0:0');
        expect(container.textContent).toContain('Sentence 1/2');

        vi.mocked(revisionService.regenerate).mockResolvedValue({
            text: FIRST, status: 'proposed', proposal: 'Another version.', proposal_id: 'p2', checks: null,
            diff: [['del', FIRST], ['ins', 'Another version.']],
        });
        await act(async () => useAcademicMarksStore.getState().requestAction('0:0', 'regenerate'));
        expect(useAcademicMarksStore.getState().details['0:0'].position).toBe('2/2');
        await act(async () => useAcademicMarksStore.getState().requestAction('0:0', 'prev'));
        expect(useAcademicMarksStore.getState().details['0:0'].position).toBe('1/2');

        await act(async () => useAcademicMarksStore.getState().requestAction('0:0', 'accept'));
        expect(source).toContain(PROPOSAL);
        expect(useAcademicMarksStore.getState().openKeys).toEqual(['0:1']);
        await act(async () => useAcademicMarksStore.getState().requestAction('0:1', 'dismiss'));
        expect(useAcademicMarksStore.getState().openKeys).toEqual([]);
    });
});

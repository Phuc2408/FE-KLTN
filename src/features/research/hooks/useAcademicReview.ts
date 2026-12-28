'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { InlineDetail } from '@/features/editor/codemirror/academicMarks';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import { revisionErrorMessage, revisionService } from '../services/revision.service';
import {
    AcademicItem,
    AcademicOption,
    AcademicReviewState,
    RevisionJob,
    RevisionSentenceResult,
} from '../types/academic.type';
import { warningLabel } from '../utils/academicWarnings';
import { chunkProse, extractProse, isSafeSlice, lineAt, ProseChunk, toSourceRange } from '../utils/latexProse';
import { useT } from '@/lib/i18n';

const POLL_MS = 1200;
const MAX_OPTIONS = 5;

const idle: AcademicReviewState = { status: 'idle', items: [], done: 0, total: 0, error: null, analyzedSource: null };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function optionOf(result: { proposal: string | null; proposal_id: string | null; diff: AcademicOption['diff'] | null;
    checks: { warnings: string[] } | null }): AcademicOption | null {
    if (!result.proposal) return null;
    return { proposal: result.proposal, proposalId: result.proposal_id, diff: result.diff ?? [['ins', result.proposal]],
        warnings: result.checks?.warnings ?? [] };
}

/** The sentences of one finished or running job worth showing: a suggestion, or flagged without a safe one. */
export function itemsOf(source: string, chunk: ProseChunk, chunkIndex: number, results: RevisionSentenceResult[]): AcademicItem[] {
    const items: AcademicItem[] = [];
    for (const result of results) {
        const option = result.status === 'proposed' ? optionOf(result) : null;
        if (!option && result.flagged !== true) continue;
        if (result.status === 'skipped') continue;
        const range = toSourceRange(chunk, result.start, result.end);
        if (!range || source.slice(range.start, range.end) !== result.text) continue;
        // The service's sentence can carry the line break that follows it; replacing that too would join two lines.
        let start = range.start;
        let end = range.end;
        while (end > start && /\s/.test(source[end - 1])) end -= 1;
        while (start < end && /\s/.test(source[start])) start += 1;
        const original = source.slice(start, end);
        if (!original || !isSafeSlice(original)) continue;
        if (option) option.proposal = option.proposal.trim();
        if (option && (!option.proposal || !isSafeSlice(option.proposal))) continue;
        items.push({
            key: `${chunkIndex}:${result.index}`, line: lineAt(source, start), sourceStart: start, original,
            paragraph: range.paragraph.text, pRevise: result.p_revise, flagged: result.flagged,
            options: option ? [option] : [], current: 0, state: 'open', applied: null, regenerating: false, note: null,
        });
    }
    return items;
}

const byPosition = (a: AcademicItem, b: AcademicItem) => a.sourceStart - b.sourceStart;

/** What the editor's inline view draws for an open sentence: its current suggestion and what the buttons may do. */
function detailOf(item: AcademicItem): InlineDetail {
    const option = item.options[item.current];
    return {
        original: item.original,
        diff: option?.diff ?? null,
        regenerating: item.regenerating,
        canRegenerate: item.options.length < MAX_OPTIONS,
        position: item.options.length > 1 ? `${item.current + 1}/${item.options.length}` : null,
        hints: [...(option?.warnings ?? []).map(warningLabel), ...(item.note ? [item.note] : [])],
    };
}

function sendFeedback(item: AcademicItem, action: 'accepted' | 'rejected') {
    const option = item.options[item.current];
    if (!option?.proposalId) return;
    void revisionService.feedback({ proposal_id: option.proposalId, action, p_revise: item.pRevise, flagged: item.flagged })
        .catch(() => undefined);                               // feedback must never get in the writer's way
}

/**
 * The academic reviewer: sends the prose of the open file to the revision service, shows each suggestion where it
 * belongs, and changes the source only when the writer accepts one.
 */
export function useAcademicReview(
    getSource: () => string,
    applyReplacement: (original: string, replacement: string) => boolean,
) {
    const { t } = useT();
    const [state, setState] = useState<AcademicReviewState>(idle);
    const runRef = useRef(0);
    const jobRef = useRef<string | null>(null);
    const stateRef = useRef(state);
    useEffect(() => {
        stateRef.current = state;
    }, [state]);

    const markRunRef = useRef(0);

    useEffect(() => () => {
        runRef.current += 1;                                   // stop polling when the panel goes away
        useAcademicMarksStore.getState().clear();
    }, []);

    // The editor highlights every sentence still waiting for the writer, and in the inline view draws its suggestion.
    useEffect(() => {
        const open = state.items.filter((item) => item.state === 'open');
        useAcademicMarksStore.getState().publish(
            markRunRef.current,
            state.items.map((item) => {
                // Once accepted, the suggestion is what stands in the paper.
                const text = item.state === 'accepted' && item.applied ? item.applied : item.original;
                return { key: item.key, from: item.sourceStart, to: item.sourceStart + text.length, text, line: item.line };
            }),
            open.map((item) => item.key),
            Object.fromEntries(open.map((item) => [item.key, detailOf(item)])),
        );
    }, [state.items]);

    const update = useCallback((key: string, change: (item: AcademicItem) => AcademicItem) => {
        setState((current) => ({ ...current, items: current.items.map((item) => (item.key === key ? change(item) : item)) }));
    }, []);

    const run = useCallback(async () => {
        const run = ++runRef.current;
        const source = getSource();
        const chunks = chunkProse(extractProse(source));
        if (!chunks.length) {
            setState({ ...idle, status: 'error', error: t("The open file has no prose to analyze.") });
            return;
        }
        markRunRef.current = useAcademicMarksStore.getState().startRun();
        setState({ status: 'running', items: [], done: 0, total: 0, error: null, analyzedSource: source });
        let done = 0;
        let total = 0;
        const found: AcademicItem[] = [];
        try {
            for (const [chunkIndex, chunk] of chunks.entries()) {
                const job = await revisionService.create(chunk.text);
                if (run !== runRef.current) return;
                jobRef.current = job.id;
                total += job.total;
                let snapshot: RevisionJob | null = null;
                for (;;) {
                    snapshot = await revisionService.get(job.id);
                    if (run !== runRef.current) return;
                    const partial = itemsOf(source, chunk, chunkIndex, snapshot.results);
                    setState((current) => ({ ...current, items: [...found, ...partial].sort(byPosition),
                        done: done + snapshot!.completed, total }));
                    if (snapshot.status !== 'queued' && snapshot.status !== 'running') break;
                    await wait(POLL_MS);
                    if (run !== runRef.current) return;
                }
                if (snapshot.status === 'failed') throw new Error(t("The service could not finish this part of the paper."));
                found.push(...itemsOf(source, chunk, chunkIndex, snapshot.results));
                done += snapshot.completed;
            }
            jobRef.current = null;
            setState((current) => ({ ...current, status: 'complete', items: [...found].sort(byPosition), done, total }));
        } catch (error) {
            if (run !== runRef.current) return;
            jobRef.current = null;
            setState((current) => ({ ...current, status: 'error', error: revisionErrorMessage(error) }));
        }
    }, [getSource, t]);

    const cancel = useCallback(() => {
        runRef.current += 1;
        const job = jobRef.current;
        jobRef.current = null;
        if (job) void revisionService.cancel(job).catch(() => undefined);
        setState((current) => ({ ...current, status: current.items.length ? 'complete' : 'idle' }));
    }, []);

    const accept = useCallback((key: string) => {
        const item = stateRef.current.items.find((entry) => entry.key === key);
        const option = item?.options[item.current];
        if (!item || !option || item.state !== 'open') return;
        if (!applyReplacement(item.original, option.proposal)) {
            update(key, (entry) => ({ ...entry, note: t("The original sentence is no longer in the file; it may have been edited. Analyze again.") }));
            return;
        }
        update(key, (entry) => ({ ...entry, state: 'accepted', applied: option.proposal, note: null }));
        sendFeedback(item, 'accepted');
    }, [applyReplacement, update, t]);

    const undo = useCallback((key: string) => {
        const item = stateRef.current.items.find((entry) => entry.key === key);
        if (!item || item.state !== 'accepted' || !item.applied) return;
        if (!applyReplacement(item.applied, item.original)) {
            update(key, (entry) => ({ ...entry, note: t("Cannot undo: the sentence changed after it was applied. Use Ctrl+Z in the editor.") }));
            return;
        }
        update(key, (entry) => ({ ...entry, state: 'open', applied: null, note: null }));
    }, [applyReplacement, update, t]);

    const dismiss = useCallback((key: string) => {
        const item = stateRef.current.items.find((entry) => entry.key === key);
        if (!item || item.state !== 'open') return;
        update(key, (entry) => ({ ...entry, state: 'dismissed', note: null }));
        sendFeedback(item, 'rejected');
    }, [update]);

    const restore = useCallback((key: string) => {
        update(key, (entry) => (entry.state === 'dismissed' ? { ...entry, state: 'open' } : entry));
    }, [update]);

    const select = useCallback((key: string, index: number) => {
        update(key, (entry) => (index >= 0 && index < entry.options.length ? { ...entry, current: index } : entry));
    }, [update]);

    const regenerate = useCallback(async (key: string) => {
        const item = stateRef.current.items.find((entry) => entry.key === key);
        if (!item || item.state !== 'open' || item.regenerating || item.options.length >= MAX_OPTIONS) return;
        update(key, (entry) => ({ ...entry, regenerating: true, note: null }));
        try {
            const result = await revisionService.regenerate({
                text: item.original, paragraph: item.paragraph, avoid: item.options.map((option) => option.proposal),
            });
            const option = result.status === 'proposed' ? optionOf(result) : null;
            update(key, (entry) => {
                if (!option || !isSafeSlice(option.proposal)) {
                    return { ...entry, regenerating: false, note: t("No other safe suggestion was found for this sentence.") };
                }
                const options = [...entry.options, option];
                return { ...entry, regenerating: false, options, current: options.length - 1 };
            });
        } catch (error) {
            update(key, (entry) => ({ ...entry, regenerating: false, note: revisionErrorMessage(error) }));
        }
    }, [update, t]);

    const reset = useCallback(() => {
        runRef.current += 1;
        jobRef.current = null;
        useAcademicMarksStore.getState().clear();
        setState(idle);
    }, []);

    /** Selects the sentence in the editor and scrolls to it. */
    const reveal = useCallback((key: string) => {
        useAcademicMarksStore.getState().revealMark(key);
    }, []);

    // The buttons the inline view draws after each sentence in the editor.
    useEffect(() => useAcademicMarksStore.subscribe((store, previous) => {
        const action = store.action;
        if (!action || action === previous.action) return;
        if (action.kind === 'accept') accept(action.key);
        else if (action.kind === 'dismiss') dismiss(action.key);
        else if (action.kind === 'regenerate') void regenerate(action.key);
        else {
            const item = stateRef.current.items.find((entry) => entry.key === action.key);
            if (item) select(item.key, item.current + (action.kind === 'next' ? 1 : -1));
        }
    }), [accept, dismiss, regenerate, select]);

    return {
        state,
        run,
        cancel,
        accept,
        undo,
        dismiss,
        restore,
        select,
        regenerate,
        reset,
        reveal,
        maxOptions: MAX_OPTIONS,
        isStale: state.analyzedSource !== null && state.status !== 'running' && state.analyzedSource !== getSource()
            && state.items.every((item) => item.state !== 'accepted'),
    };
}

export type AcademicReview = ReturnType<typeof useAcademicReview>;

'use client';

import { useCallback, useMemo, useState } from 'react';
import { mockResearchService } from '@/lib/mock/research';
import {
    GuidelineInput,
    GuidelineResult,
    ModuleState,
    ReferenceResult,
    ReviewResult,
} from '../types/research.type';
import { msg, useT } from '@/lib/i18n';

const idleState = <T,>(): ModuleState<T> => ({
    status: 'idle',
    result: null,
    error: null,
});

const errorMessage = (error: unknown) => {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return msg("Could not complete the simulated analysis.");
};

export function useResearchAssistant(getSource: () => string) {
    const { t } = useT();
    const [review, setReview] = useState<ModuleState<ReviewResult>>(idleState);
    const [guideline, setGuideline] = useState<ModuleState<GuidelineResult>>(idleState);
    const [references, setReferences] = useState<ModuleState<ReferenceResult>>(idleState);
    const [lastAnalyzedSource, setLastAnalyzedSource] = useState<string | null>(null);

    const readSource = useCallback(() => {
        const source = getSource();
        if (!source.trim()) {
            throw new Error(t("The current file has no content to analyse."));
        }
        return source;
    }, [getSource, t]);

    const runReview = useCallback(async () => {
        setReview((current) => ({ ...current, status: 'running', error: null }));
        try {
            const source = readSource();
            const result = await mockResearchService.review(source);
            setReview({ status: 'complete', result, error: null });
            setLastAnalyzedSource(source);
            return result;
        } catch (error) {
            const message = errorMessage(error);
            setReview({ status: 'error', result: null, error: message });
            throw error;
        }
    }, [readSource]);

    const runGuideline = useCallback(async (input: GuidelineInput) => {
        setGuideline((current) => ({ ...current, status: 'running', error: null }));
        try {
            const source = readSource();
            const result = await mockResearchService.guideline(source, input);
            setGuideline({ status: 'complete', result, error: null });
            setLastAnalyzedSource(source);
            return result;
        } catch (error) {
            const message = errorMessage(error);
            setGuideline({ status: 'error', result: null, error: message });
            throw error;
        }
    }, [readSource]);

    const runReferences = useCallback(async () => {
        setReferences((current) => ({ ...current, status: 'running', error: null }));
        try {
            const source = readSource();
            const result = await mockResearchService.references(source);
            setReferences({ status: 'complete', result, error: null });
            setLastAnalyzedSource(source);
            return result;
        } catch (error) {
            const message = errorMessage(error);
            setReferences({ status: 'error', result: null, error: message });
            throw error;
        }
    }, [readSource]);

    const reset = useCallback(() => {
        setReview(idleState());
        setGuideline(idleState());
        setReferences(idleState());
        setLastAnalyzedSource(null);
    }, []);

    const completedModules = useMemo(
        () => [review, guideline, references].filter((module) => module.status === 'complete').length,
        [guideline, references, review]
    );

    const isRunning = [review, guideline, references].some(
        (module) => module.status === 'running'
    );
    const hasAnalysis = [review, guideline, references].some(
        (module) => module.result !== null
    );

    return {
        review,
        guideline,
        references,
        runReview,
        runGuideline,
        runReferences,
        reset,
        completedModules,
        isRunning,
        isStale: hasAnalysis && lastAnalyzedSource !== getSource(),
    };
}

'use client';

import { useCallback, useMemo, useState } from 'react';
import { mockResearchService } from '@/lib/mock/research';
import {
    FigureDraft,
    GuidelineInput,
    GuidelineResult,
    ModuleState,
    PlagiarismResult,
    ReferenceResult,
    ReviewResult,
} from '../types/research.type';

const idleState = <T,>(): ModuleState<T> => ({
    status: 'idle',
    result: null,
    error: null,
});

const errorMessage = (error: unknown) => {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return 'Không thể hoàn tất phân tích mô phỏng.';
};

export function useResearchAssistant(getSource: () => string) {
    const [review, setReview] = useState<ModuleState<ReviewResult>>(idleState);
    const [plagiarism, setPlagiarism] = useState<ModuleState<PlagiarismResult>>(idleState);
    const [guideline, setGuideline] = useState<ModuleState<GuidelineResult>>(idleState);
    const [references, setReferences] = useState<ModuleState<ReferenceResult>>(idleState);
    const [figure, setFigure] = useState<ModuleState<FigureDraft>>(idleState);
    const [lastAnalyzedSource, setLastAnalyzedSource] = useState<string | null>(null);

    const readSource = useCallback(() => {
        const source = getSource();
        if (!source.trim()) {
            throw new Error('File hiện tại chưa có nội dung để phân tích.');
        }
        return source;
    }, [getSource]);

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

    const runPlagiarism = useCallback(async () => {
        setPlagiarism((current) => ({ ...current, status: 'running', error: null }));
        try {
            const source = readSource();
            const result = await mockResearchService.plagiarism(source);
            setPlagiarism({ status: 'complete', result, error: null });
            setLastAnalyzedSource(source);
            return result;
        } catch (error) {
            const message = errorMessage(error);
            setPlagiarism({ status: 'error', result: null, error: message });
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

    const generateFigure = useCallback(async (
        prompt: string,
        options: Pick<FigureDraft, 'layout' | 'palette'>
    ) => {
        setFigure((current) => ({ ...current, status: 'running', error: null }));
        try {
            if (!prompt.trim()) {
                throw new Error('Hãy mô tả hình kỹ thuật cần tạo.');
            }
            const result = await mockResearchService.figure(prompt, options);
            setFigure({ status: 'complete', result, error: null });
            return result;
        } catch (error) {
            const message = errorMessage(error);
            setFigure({ status: 'error', result: null, error: message });
            throw error;
        }
    }, []);

    const reset = useCallback(() => {
        setReview(idleState());
        setPlagiarism(idleState());
        setGuideline(idleState());
        setReferences(idleState());
        setFigure(idleState());
        setLastAnalyzedSource(null);
    }, []);

    const completedModules = useMemo(
        () => [review, plagiarism, guideline, references].filter((module) => module.status === 'complete').length,
        [guideline, plagiarism, references, review]
    );

    const isRunning = [review, plagiarism, guideline, references, figure].some(
        (module) => module.status === 'running'
    );
    const hasAnalysis = [review, plagiarism, guideline, references].some(
        (module) => module.result !== null
    );

    return {
        review,
        plagiarism,
        guideline,
        references,
        figure,
        runReview,
        runPlagiarism,
        runGuideline,
        runReferences,
        generateFigure,
        reset,
        completedModules,
        isRunning,
        isStale: hasAnalysis && lastAnalyzedSource !== getSource(),
    };
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { aiService } from '../services/ai.service';
import { AiDetectionResult, AiSourceFormat } from '../types/ai.type';
import { aiErrorMessage } from '../utils/detection';
import { useT } from '@/lib/i18n';

interface ScanState {
    scope: string;
    result: AiDetectionResult | null;
    isScanning: boolean;
    error: string | null;
    scannedSelection: boolean;
    sourceSnapshot: string | null;
    scannedDocument: boolean;
    phase: 'preparing' | 'analyzing' | null;
}

const empty = (scope: string): ScanState => ({ scope, result: null, isScanning: false, error: null, scannedSelection: false, sourceSnapshot: null, scannedDocument: false, phase: null });

export function useAiDetector(projectId?: string, nodeId?: string | null, currentSource = '') {
    const { t } = useT();
    const scope = `${projectId ?? ''}:${nodeId ?? ''}`;
    const [state, setState] = useState<ScanState>(() => empty(scope));
    const pending = useRef<{ id: number; controller?: AbortController }>({ id: 0 });

    useEffect(() => () => {
        pending.current.controller?.abort();
        pending.current.id += 1;
    }, [scope]);

    const execute = useCallback(async (
        action: (signal: AbortSignal) => Promise<AiDetectionResult>, isSelection = false, sourceSnapshot: string | null = null,
        scannedDocument = false,
    ) => {
        pending.current.controller?.abort();
        const controller = new AbortController();
        const id = ++pending.current.id;
        pending.current.controller = controller;
        setState({ ...empty(scope), isScanning: true, scannedSelection: isSelection, sourceSnapshot,
            scannedDocument, phase: scannedDocument ? 'preparing' : 'analyzing' });
        try {
            const result = await action(controller.signal);
            if (pending.current.id === id && !controller.signal.aborted) {
                setState({ scope, result, error: null, isScanning: false, scannedSelection: isSelection,
                    sourceSnapshot, scannedDocument, phase: null });
            }
        } catch (error) {
            if (pending.current.id === id && !controller.signal.aborted) {
                setState({ ...empty(scope), error: aiErrorMessage(error) });
            }
        }
    }, [scope]);

    const scan = useCallback(async (text: string, options?: {
        nodeId?: string; isSelection?: boolean; sourceFormat?: AiSourceFormat; sourceSnapshot?: string;
    }) => execute(async (signal) => {
        if (!text.trim()) throw new Error(t("There is nothing to scan."));
        return aiService.detect({ text, projectId, nodeId: options?.nodeId, sourceFormat: options?.sourceFormat ?? 'text' }, signal);
    }, options?.isSelection, options?.sourceSnapshot ?? null), [execute, projectId, t]);

    const scanFile = useCallback((file: File) => execute(
        (signal) => aiService.detectFile(file, { projectId }, signal),
    ), [execute, projectId]);

    const scanCompiledDocument = useCallback((preparePdf: (signal: AbortSignal) => Promise<string>, filename: string) => execute(
        async (signal) => {
            const url = await preparePdf(signal);
            signal.throwIfAborted();
            const response = await fetch(url, { signal });
            if (!response.ok) throw new Error(t("Could not read the PDF that was just built. Compile again."));
            const blob = await response.blob();
            signal.throwIfAborted();
            const file = new File([blob], filename, { type: 'application/pdf' });
            setState((previous) => ({ ...previous, phase: 'analyzing' }));
            return aiService.detectFile(file, { projectId }, signal);
        }, false, currentSource, true,
    ), [execute, projectId, currentSource, t]);

    const reset = useCallback(() => {
        pending.current.controller?.abort();
        pending.current.id += 1;
        setState(empty(scope));
    }, [scope]);

    const visible = state.scope === scope ? state : empty(scope);
    return {
        ...visible, scan, scanFile, scanCompiledDocument, reset,
        isStale: visible.result !== null && visible.sourceSnapshot !== null && visible.sourceSnapshot !== currentSource,
    };
}

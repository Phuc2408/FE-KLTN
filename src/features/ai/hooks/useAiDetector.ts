"use client";

import { useCallback, useState } from "react";
import { aiService } from "../services/ai.service";
import { AiDetectionResult } from "../types/ai.type";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || "Quét AI thất bại");
    }

    return "Quét AI thất bại";
};

export function useAiDetector(projectId?: string) {
    const [result, setResult] = useState<AiDetectionResult | null>(null);
    const [isScanning, setIsScanning] = useState(false);
    const [error, setError] = useState<string | null>(null);
    /** Whether the last scan covered a selection rather than the whole document. */
    const [scannedSelection, setScannedSelection] = useState(false);

    const scan = useCallback(
        async (text: string, options?: { nodeId?: string; isSelection?: boolean }) => {
            if (!text.trim()) {
                setError("Không có nội dung để quét.");
                setResult(null);
                return;
            }

            setIsScanning(true);
            setError(null);

            try {
                const detection = await aiService.detect({
                    text,
                    projectId,
                    nodeId: options?.nodeId,
                });

                setResult(detection);
                setScannedSelection(Boolean(options?.isSelection));
            } catch (err) {
                setError(getErrorMessage(err));
                setResult(null);
            } finally {
                setIsScanning(false);
            }
        },
        [projectId]
    );

    const reset = useCallback(() => {
        setResult(null);
        setError(null);
    }, []);

    return { result, isScanning, error, scannedSelection, scan, reset };
}

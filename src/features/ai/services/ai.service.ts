import { clientApi } from '@/lib/api-instance';
import { IBackendRes } from '@/types/base.type';
import { AiDetectRequest, AiDetectionResult } from '../types/ai.type';
import { AI_TIMEOUT_MS, validateAiFile } from '../utils/detection';
import { msg } from '@/lib/i18n';

function readDetection(response: IBackendRes<AiDetectionResult>): AiDetectionResult {
    const data = response.data;
    if (!response.success || !data || data.offsetEncoding !== 'utf-16' || !Array.isArray(data.units)
        || typeof data.text !== 'string' || !data.input || !data.estimation || !data.decision) {
        throw new Error(!response.success && response.message ? response.message : msg("The AI result does not match the detector version."));
    }
    return data;
}

/** All requests use the authenticated gateway; full mock mode remains explicit. */
export const aiService = {
    async detect(payload: AiDetectRequest, signal?: AbortSignal) {
        const response = await clientApi.post<AiDetectRequest, IBackendRes<AiDetectionResult>>(
            '/ai/detect', payload, { timeout: AI_TIMEOUT_MS, signal },
        );
        return readDetection(response);
    },
    async detectFile(file: File, scope?: { projectId?: string }, signal?: AbortSignal) {
        const error = validateAiFile(file);
        if (error) throw new Error(error);
        const body = new FormData();
        body.append('file', file);
        if (scope?.projectId) body.append('projectId', scope.projectId);
        const response = await clientApi.post<FormData, IBackendRes<AiDetectionResult>>(
            '/ai/detect-file', body, { timeout: AI_TIMEOUT_MS, signal },
        );
        return readDetection(response);
    },
};

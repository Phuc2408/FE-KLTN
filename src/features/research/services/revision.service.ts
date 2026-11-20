import { clientApi } from '@/lib/api-instance';
import { IBackendRes } from '@/types/base.type';
import {
    CreatedRevisionJob,
    RegenerateRequest,
    RegenerateResult,
    RevisionFeedback,
    RevisionJob,
} from '../types/academic.type';

/** A regenerate call samples and verifies up to three candidates on the model server. */
const REGENERATE_TIMEOUT_MS = 60000;

function unwrap<T>(response: IBackendRes<T>): T {
    if (!response.success || response.data === undefined) {
        throw new Error(response.message || 'The academic style service returned an invalid response.');
    }
    return response.data;
}

/** Academic revision through the authenticated gateway (`/ai/revisions`). Nothing here edits the source. */
export const revisionService = {
    async create(text: string): Promise<CreatedRevisionJob> {
        return unwrap(await clientApi.post<{ text: string }, IBackendRes<CreatedRevisionJob>>('/ai/revisions', { text }));
    },
    async get(id: string): Promise<RevisionJob> {
        return unwrap(await clientApi.get<unknown, IBackendRes<RevisionJob>>(`/ai/revisions/${encodeURIComponent(id)}`));
    },
    async cancel(id: string): Promise<void> {
        await clientApi.delete(`/ai/revisions/${encodeURIComponent(id)}`);
    },
    async regenerate(body: RegenerateRequest): Promise<RegenerateResult> {
        return unwrap(await clientApi.post<RegenerateRequest, IBackendRes<RegenerateResult>>(
            '/ai/revisions/regenerate', body, { timeout: REGENERATE_TIMEOUT_MS },
        ));
    },
    async feedback(body: RevisionFeedback): Promise<void> {
        await clientApi.post('/ai/revisions/feedback', body);
    },
};

/** A message for the writer from a gateway or network error. */
export function revisionErrorMessage(error: unknown): string {
    const value = typeof error === 'object' && error !== null ? (error as { code?: string; message?: string }) : {};
    switch (value.code) {
        case 'DEPENDENCY_UNAVAILABLE':
            return 'The academic style service is not ready (the model is loading or not running). Try again in a few minutes.';
        case 'AI_REVISION_BUSY':
            return 'The service is busy with other papers. Try again in a few seconds.';
        case 'AI_REVISION_NOT_FOUND':
            return 'The analysis expired or the service restarted. Run it again.';
        case 'UPLOAD_TOO_LARGE':
            return 'The file is too long to analyze at once.';
        case 'ECONNABORTED':
        case 'ETIMEDOUT':
            return 'The service took too long to respond. Try again.';
        case 'ERR_NETWORK':
            return 'Cannot reach the API gateway. Check your connection.';
        default:
            return value.message || 'The academic style analysis could not be completed.';
    }
}

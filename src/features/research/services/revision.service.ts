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
        throw new Error(response.message || 'Dịch vụ sửa văn phong trả về kết quả không hợp lệ.');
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
            return 'Dịch vụ sửa văn phong chưa sẵn sàng (model đang tải hoặc chưa chạy). Hãy thử lại sau ít phút.';
        case 'AI_REVISION_BUSY':
            return 'Dịch vụ đang xử lý nhiều bài cùng lúc. Hãy thử lại sau ít giây.';
        case 'AI_REVISION_NOT_FOUND':
            return 'Phiên phân tích đã hết hạn hoặc dịch vụ vừa khởi động lại. Hãy chạy lại.';
        case 'UPLOAD_TOO_LARGE':
            return 'File quá dài để phân tích một lần.';
        case 'ECONNABORTED':
        case 'ETIMEDOUT':
            return 'Dịch vụ phản hồi quá lâu. Hãy thử lại.';
        case 'ERR_NETWORK':
            return 'Không kết nối được API gateway. Hãy kiểm tra kết nối.';
        default:
            return value.message || 'Không thể hoàn tất phân tích văn phong học thuật.';
    }
}

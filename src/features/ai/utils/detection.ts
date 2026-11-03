import type { AiDetectionResult, AiUnit } from '../types/ai.type';

export const AI_TIMEOUT_MS = 125000;
export const AI_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const percentage = (fraction: number) => `${(100 * fraction).toFixed(1)}%`;

export function validateAiFile(file: Pick<File, 'name' | 'size'>): string | null {
    if (!/\.(txt|pdf)$/i.test(file.name)) return 'Chỉ hỗ trợ tệp TXT (UTF-8) hoặc PDF có văn bản.';
    if (file.size > AI_MAX_UPLOAD_BYTES) return 'Tệp vượt quá giới hạn 20 MB.';
    if (file.size === 0) return 'Tệp không có nội dung.';
    return null;
}

/** Preserve every character; React renders these pieces without HTML injection. */
export function highlightedText(result: Pick<AiDetectionResult, 'text' | 'units'>) {
    const parts: Array<{ text: string; unit?: AiUnit }> = [];
    let position = 0;
    for (const unit of [...result.units].filter((item) => item.flagged).sort((a, b) => a.start - b.start)) {
        if (unit.start < position || unit.start < 0 || unit.end > result.text.length || unit.end <= unit.start) continue;
        if (unit.start > position) parts.push({ text: result.text.slice(position, unit.start) });
        parts.push({ text: result.text.slice(unit.start, unit.end), unit });
        position = unit.end;
    }
    if (position < result.text.length) parts.push({ text: result.text.slice(position) });
    return parts;
}

export function aiErrorMessage(error: unknown): string {
    const value = typeof error === 'object' && error !== null ? error as { code?: string; message?: string } : {};
    if (value.code === 'AI_BUSY') return 'Detector đang xử lý một tài liệu khác. Hãy thử lại sau ít giây.';
    if (value.code === 'PROJECT_FORBIDDEN') return 'Bạn cần quyền owner hoặc editor để phân tích nội dung dự án này.';
    if (value.code === 'DEPENDENCY_UNAVAILABLE') return 'Dịch vụ AI chưa sẵn sàng. Hãy thử lại sau.';
    if (value.code === 'UPLOAD_TOO_LARGE') return 'Nội dung hoặc tệp vượt quá giới hạn cho phép (tệp tối đa 20 MB).';
    if (value.code === 'ECONNABORTED' || value.code === 'ETIMEDOUT') return 'Phân tích quá thời gian chờ. Hãy thử tài liệu ngắn hơn.';
    if (value.code === 'ERR_NETWORK') return 'Không kết nối được API gateway. Hãy kiểm tra kết nối.';
    return value.message || 'Không thể hoàn tất phân tích AI.';
}

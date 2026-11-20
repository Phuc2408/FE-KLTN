import type { AiDetectionResult, AiUnit } from '../types/ai.type';

export const AI_TIMEOUT_MS = 125000;
export const AI_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const percentage = (fraction: number) => `${(100 * fraction).toFixed(1)}%`;

export function validateAiFile(file: Pick<File, 'name' | 'size'>): string | null {
    if (!/\.(txt|pdf)$/i.test(file.name)) return 'Only TXT (UTF-8) files or PDFs with text are supported.';
    if (file.size > AI_MAX_UPLOAD_BYTES) return 'The file is larger than the 20 MB limit.';
    if (file.size === 0) return 'The file is empty.';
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
    if (value.code === 'AI_BUSY') return 'The detector is busy with another document. Try again in a few seconds.';
    if (value.code === 'PROJECT_FORBIDDEN') return 'You need the owner or editor role to analyse this project.';
    if (value.code === 'DEPENDENCY_UNAVAILABLE') return 'The AI service is not ready yet. Try again later.';
    if (value.code === 'UPLOAD_TOO_LARGE') return 'The content or file is over the limit (files up to 20 MB).';
    if (value.code === 'ECONNABORTED' || value.code === 'ETIMEDOUT') return 'The analysis timed out. Try a shorter document.';
    if (value.code === 'ERR_NETWORK') return 'Could not reach the API gateway. Check your connection.';
    return value.message || 'Could not complete the AI analysis.';
}

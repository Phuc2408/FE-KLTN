import { describe, expect, it } from 'vitest';
import { detectionFixture } from '../__tests__/fixture';
import { aiErrorMessage, highlightedText, validateAiFile } from './detection';

describe('detector text and errors', () => {
    it('highlights UTF-16 spans while preserving the full normalized text', () => {
        const result = detectionFixture();
        const parts = highlightedText(result);
        expect(parts.map((part) => part.text).join('')).toBe(result.text);
        expect(parts.find((part) => part.unit)?.text).toBe('hello');
        expect(parts[0].text).toBe('😀 ');
    });

    it('does not duplicate text when an invalid or overlapping span is received', () => {
        const result = detectionFixture();
        result.units.push({ ...result.units[0], idx: 1, start: 4, end: 10 });
        result.units.push({ ...result.units[0], idx: 2, start: -1, end: 3 });
        result.units.push({ ...result.units[0], idx: 3, start: 0, end: 10000 });
        expect(highlightedText(result).map((part) => part.text).join('')).toBe(result.text);
    });

    it('validates actual file size and extension', () => {
        expect(validateAiFile({ name: 'PAPER.PDF', size: 1024 })).toBeNull();
        expect(validateAiFile({ name: 'paper.txt', size: 0 })).not.toBeNull();
        expect(validateAiFile({ name: 'paper.exe', size: 1024 })).not.toBeNull();
        expect(validateAiFile({ name: 'paper.pdf', size: 20 * 1024 * 1024 + 1 })).not.toBeNull();
    });

    it('explains busy, authorization, dependency, and timeout failures', () => {
        expect(aiErrorMessage({ code: 'AI_BUSY' })).toContain('tài liệu khác');
        expect(aiErrorMessage({ code: 'PROJECT_FORBIDDEN' })).toContain('owner');
        expect(aiErrorMessage({ code: 'DEPENDENCY_UNAVAILABLE' })).toContain('chưa sẵn sàng');
        expect(aiErrorMessage({ code: 'ECONNABORTED' })).toContain('thời gian');
        expect(aiErrorMessage({ code: 'AI_TEXT_LENGTH_INVALID', message: 'Need five units' })).toBe('Need five units');
    });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clientApi } from '@/lib/api-instance';
import { conferenceService } from './conference.service';
vi.mock('@/lib/api-instance', () => ({ clientApi: { post: vi.fn() } }));
describe('PDF comment transport', () => {
    beforeEach(() => vi.clearAllMocks());
    it('sends the selected quote and page rectangles as JSON beside the comment fields', () => {
        const selection = { quote: 'Selected words', rects: [{ page: 1, x: 0.1, y: 0.2, width: 0.4, height: 0.02 }] };
        conferenceService.addComment('paper', {
            versionId: 'v1',
            page: 1,
            x: 0.1,
            y: 0.2,
            text: 'Feedback',
            images: [],
            selection,
        });
        const form = vi.mocked(clientApi.post).mock.calls[0][1] as FormData;
        expect(JSON.parse(String(form.get('selection')))).toEqual(selection);
        expect(form.get('versionId')).toBe('v1');
    });
    it('keeps point comments and replies compatible without inventing a selection', () => {
        conferenceService.addComment('paper', {
            versionId: 'v1',
            parentId: 'root',
            page: 1,
            x: 0.1,
            y: 0.2,
            text: 'Reply',
            images: [],
            selection: null,
        });
        const form = vi.mocked(clientApi.post).mock.calls[0][1] as FormData;
        expect(form.has('selection')).toBe(false);
        expect(form.get('parentId')).toBe('root');
    });
});

import { describe, expect, it } from 'vitest';
import type { PaperComment } from '../types/conference.type';
import { commentRootId, commentThreads } from './comment-threads';
const comment = (id: string, parentId: string | null = null, page = 1) =>
    ({
        id,
        parentId,
        page,
        x: 0.2,
        y: 0.2,
        versionId: 'v1',
        createdAt: `2026-11-15T00:00:0${id.length}Z`,
    }) as PaperComment;

describe('review conversations', () => {
    it('keeps nested replies together and navigates a reply link to its root highlight', () => {
        const root = comment('a'),
            reply = comment('bb', 'a'),
            nested = comment('ccc', 'bb');
        const input = [nested, root, reply];
        expect(commentThreads(input)).toEqual([{ root, replies: [reply, nested] }]);
        expect(commentRootId(input, nested.id)).toBe(root.id);
        expect(input).toEqual([nested, root, reply]);
    });
    it('keeps conversations visible after the original comment was deleted', () => {
        const orphan = comment('a', 'missing'),
            reply = comment('bb', 'a');
        expect(commentThreads([reply, orphan])).toEqual([{ root: orphan, replies: [reply] }]);
    });
    it('never merges different PDF versions and never loops on malformed legacy parents', () => {
        const first = comment('a', 'bb'),
            second = comment('bb', 'a');
        const different = { ...comment('ccc', 'a'), versionId: 'v2' };
        const threads = commentThreads([first, second, different]);
        expect(
            threads
                .flatMap((thread) => [thread.root, ...thread.replies])
                .map((item) => item.id)
                .sort(),
        ).toEqual(['a', 'bb', 'ccc']);
        expect(commentRootId([first, different], 'ccc')).toBe('ccc');
    });
});

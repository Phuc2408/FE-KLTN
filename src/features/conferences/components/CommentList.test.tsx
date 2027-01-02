import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaperComment } from '../types/conference.type';
import { CommentList } from './CommentList';
vi.mock('./CommentAttachments', () => ({ CommentAttachments: () => null }));
const rootComment = {
    id: 'root',
    versionId: 'v1',
    page: 1,
    x: 0.2,
    y: 0.3,
    text: 'Clarify this sentence.',
    attachments: [],
    author: { id: 'teacher', name: 'Teacher', email: 't@example.com' },
    authorRole: 'advisor',
    createdAt: '2026-11-15T00:00:00Z',
    resolved: false,
    parentId: null,
    selection: { quote: 'Selected paragraph', rects: [{ page: 1, x: 0.2, y: 0.3, width: 0.5, height: 0.02 }] },
} as PaperComment;
const reply = {
    ...rootComment,
    id: 'reply',
    text: 'Student response',
    parentId: 'root',
    selection: null,
    author: { id: 'student', name: 'Student', email: 's@example.com' },
    authorRole: 'student',
} as PaperComment;
describe('review comment cards', () => {
    let container: HTMLDivElement, root: Root;
    const onSelect = vi.fn(),
        onReply = vi.fn(),
        onDelete = vi.fn();
    const render = async (activeCommentId: string | null = null, comments: PaperComment[] = [rootComment, reply], currentUserId = 'student') =>
        act(async () =>
            root.render(
                createElement(CommentList, {
                    paperId: 'paper',
                    comments,
                    activeCommentId,
                    onSelect,
                    onReply,
                    onDelete,
                    currentUserId,
                    emptyText: 'No comments',
                }),
            ),
        );
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        HTMLElement.prototype.scrollIntoView = vi.fn();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        onReply.mockResolvedValue(undefined);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });
    it('shows the selected quote, keeps replies in their card and opens the PDF position', async () => {
        await render();
        expect(container.querySelector('blockquote')?.textContent).toBe('Selected paragraph');
        expect(container.textContent).toContain('1 reply');
        expect(container.textContent).not.toContain('Student response');
        await act(async () => container.querySelector('blockquote')!.closest('button')!.click());
        expect(onSelect).toHaveBeenCalledWith('root');
        await render('reply');
        expect(container.textContent).toContain('Student response');
        expect(container.querySelectorAll('[data-comment-thread]')).toHaveLength(1);
        expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
    });
    it('preserves a reply draft when delivery fails and submits to the root thread', async () => {
        onReply.mockRejectedValueOnce(new Error('Offline'));
        await render('root');
        const field = container.querySelector<HTMLTextAreaElement>('textarea')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'My reply');
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () =>
            container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
        );
        expect(onReply).toHaveBeenCalledWith(rootComment, 'My reply');
        expect(field.value).toBe('My reply');
        expect(container.querySelector('[role="alert"]')?.textContent).toBe('Offline');
        await act(async () =>
            container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
        );
        expect(field.value).toBe('');
    });
    it('only offers deletion for the current authors own messages', async () => {
        await render('root');
        const buttons = container.querySelectorAll<HTMLButtonElement>('button[aria-label="Delete comment"]');
        expect(buttons).toHaveLength(1);
        await act(async () => buttons[0].click());
        expect(onDelete).toHaveBeenCalledWith(reply);
    });
    it('keeps a comment that was answered, and says why it cannot be deleted', async () => {
        const deleteButton = () => container.querySelector<HTMLButtonElement>('button[aria-label="Delete comment"]')!;
        await render('root', [rootComment, reply], 'teacher');
        expect(deleteButton().disabled).toBe(true);
        expect(deleteButton().title).toBe('A comment with replies cannot be deleted.');
        await act(async () => deleteButton().click());
        expect(onDelete).not.toHaveBeenCalled();

        await render('root', [rootComment], 'teacher');
        expect(deleteButton().disabled).toBe(false);
        await act(async () => deleteButton().click());
        expect(onDelete).toHaveBeenCalledWith(rootComment);
    });

    it('shows a whole-paper thread and replies without a fake page or shifting PDF pin numbers', async () => {
        const general = { ...rootComment, id: 'general', page: null, x: null, y: null, text: 'Fix the overall layout', selection: null };
        const response = { ...reply, id: 'general-reply', parentId: general.id, page: null, x: null, y: null };
        await render(response.id, [general, rootComment, response]);
        expect(container.textContent).toContain('Whole paper');
        expect(container.textContent).not.toContain('Page null');
        expect(container.textContent).toContain('Student response');
        expect(container.querySelectorAll('button[aria-label="Show comment 1 on the PDF"]')).toHaveLength(1);
        expect(container.querySelector('[data-comment-thread="general"] button[aria-label^="Show comment"]')).toBeNull();
        const field = container.querySelector<HTMLTextAreaElement>('textarea')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'Layout updated');
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
        expect(onReply).toHaveBeenCalledWith(general, 'Layout updated');
    });
});

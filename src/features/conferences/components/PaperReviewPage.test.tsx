import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUser } from '@/types/base.type';
import { useAuthStore } from '@/stores/useAuthStore';
import { usePaperReview } from '../hooks/usePaperReview';
import type { CommentDraft, Conference, ConferenceRole, Paper, PaperComment } from '../types/conference.type';
import PaperReviewPage from './PaperReviewPage';

vi.mock('@/stores/useAuthStore', () => ({ useAuthStore: vi.fn() }));
vi.mock('../hooks/usePaperReview', () => ({ usePaperReview: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('comment=root') }));
vi.mock('./ConferenceWorkspace', () => ({ useConferenceWorkspace: () => ({ administration: false }) }));
vi.mock('./ConferenceHeader', () => ({ ConferenceHeader: () => null }));
vi.mock('./CommentAttachments', () => ({ CommentAttachments: () => null }));
vi.mock('next/dynamic', () => ({
    default: () => function PdfHarness({ canComment, onDraft }: {
        canComment: boolean; onDraft: (draft: CommentDraft) => void;
    }) {
        return <div>
            <button disabled={!canComment}>Ghim vào hình/vị trí</button>
            {/* Simulate a stale PDF event as well as checking the visible permission. */}
            <button onClick={() => onDraft({ page: 1, x: 0.2, y: 0.3 })}>PDF draft event</button>
        </div>;
    },
}));

const student: IUser = { id: 'student', email: 'student@example.com', first_name: 'Student', last_name: '', role: 'user' };
const teacher: IUser = { ...student, id: 'teacher', email: 'teacher@example.com', academicRole: 'advisor' };
const person = { id: student.id, name: 'Student', email: student.email };
const conference: Conference = {
    id: 'conference', name: 'Conference', description: '', website: '', deadline: null, maxPages: null,
    templateId: 'article', templateName: 'Article', templateContent: '', inviteCode: null,
    advisor: person, createdBy: person, memberEmails: [student.email], createdAt: '',
    reviewers: [{ email: teacher.email, accountId: teacher.id, name: 'Teacher' }],
};
const comment: PaperComment = {
    id: 'root', versionId: 'v1', page: 1, x: 0.2, y: 0.3, text: 'Teacher feedback',
    attachments: [], author: { id: teacher.id, name: 'Teacher', email: teacher.email },
    authorRole: 'advisor', createdAt: '2026-11-18T00:00:00Z', resolved: false, parentId: null,
};
const paper: Paper = {
    id: 'paper', conferenceId: conference.id, groupId: 'group', projectId: 'project', title: 'Paper', groupName: 'Group',
    memberEmails: [student.email], status: 'submitted', approvedVersionId: null, reviews: [], externalSubmissions: [],
    versions: [{ id: 'v1', number: 1, fileName: 'v1.pdf', size: 100, pageCount: 1, note: '', submittedAt: '', submittedBy: person }],
    comments: [comment], history: [], createdAt: '', updatedAt: '',
};

describe('review page comment permissions', () => {
    let root: Root, container: HTMLDivElement;
    let review: ReturnType<typeof usePaperReview>;
    const render = async (user: IUser, role: ConferenceRole) => {
        vi.mocked(useAuthStore).mockReturnValue({ user });
        review.role = role;
        await act(async () => root.render(<PaperReviewPage paperId="paper" />));
    };
    const button = (text: string) => Array.from(container.querySelectorAll('button'))
        .find(item => item.textContent === text)!;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        HTMLElement.prototype.scrollIntoView = vi.fn();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        review = {
            conference, paper, role: 'student', loading: false, error: null, versionId: 'v1',
            pdf: new Blob(['%PDF']), pdfError: null, setVersionId: vi.fn(), reload: vi.fn(),
            addComment: vi.fn(), toggleResolved: vi.fn(), deleteComment: vi.fn(),
            review: vi.fn(), reply: vi.fn().mockResolvedValue(undefined), markSubmitted: vi.fn(), downloadFinal: vi.fn(),
        };
        vi.mocked(usePaperReview).mockReturnValue(review);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('prevents student PDF annotations while preserving replies to teacher feedback', async () => {
        await render(student, 'student');
        expect(button('Ghim vào hình/vị trí').disabled).toBe(true);
        await act(async () => button('PDF draft event').click());
        expect(container.textContent).not.toContain('New comment');
        const field = container.querySelector('textarea')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'My response');
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () => container.querySelector('form')!
            .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
        expect(review.reply).toHaveBeenCalledWith(comment, 'My response');
        expect(review.addComment).not.toHaveBeenCalled();
    });

    it('lets an assigned lecturer start a PDF comment', async () => {
        await render(teacher, 'advisor');
        expect(button('Ghim vào hình/vị trí').disabled).toBe(false);
        await act(async () => button('PDF draft event').click());
        expect(container.textContent).toContain('New comment');
    });

    it('posts independent whole-paper feedback without fake PDF coordinates or a review decision', async () => {
        await render(teacher, 'advisor');
        await act(async () => button('General feedback').click());
        const field = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="General feedback text"]')!;
        expect(field).not.toBeNull();
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'Please fix the layout.');
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () => button('Post comment').click());
        expect(review.addComment).toHaveBeenCalledWith({ scope: 'paper', versionId: 'v1', text: 'Please fix the layout.', images: [] });
        expect(review.review).not.toHaveBeenCalled();
    });

    it('hides an open annotation draft when the current user loses reviewer access', async () => {
        await render(teacher, 'advisor');
        await act(async () => button('PDF draft event').click());
        expect(container.textContent).toContain('New comment');
        await render(student, 'student');
        expect(container.textContent).not.toContain('New comment');
        expect(button('Ghim vào hình/vị trí').disabled).toBe(true);
    });

    it.each([
        ['admin', { ...student, role: 'admin' as const }, 'admin' as const],
        ['unassigned lecturer', { ...teacher, email: 'other@example.com' }, 'admin' as const],
    ])('does not offer annotations or replies to an %s', async (_label, user, role) => {
        await render(user, role);
        expect(button('Ghim vào hình/vị trí').disabled).toBe(true);
        await act(async () => button('PDF draft event').click());
        expect(container.textContent).not.toContain('New comment');
        expect(container.querySelector('form')).toBeNull();
    });
});

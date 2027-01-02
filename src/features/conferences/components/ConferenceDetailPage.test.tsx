import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { editorService } from '@/features/editor/services/editor.service';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import type { Conference, ConferenceDetailRes, ConferenceGroup, Paper, PaperStatus } from '../types/conference.type';
import ConferenceDetailPage from './ConferenceDetailPage';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next/link', async () => {
    const { createElement: h } = await import('react');
    return { default: (props: Record<string, unknown>) => h('a', props) };
});
vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('@/features/sharing', () => ({ ShareProjectDialog: () => null, sharingService: {} }));
vi.mock('@/features/editor/services/editor.service', () => ({ editorService: { getProject: vi.fn() } }));
vi.mock('../services/conference.service', () => ({
    conferenceService: { get: vi.fn(), removePaper: vi.fn(), remindGroup: vi.fn(), addGroupMembers: vi.fn() },
}));

const SELF = 'sv1@gm.uit.edu.vn';
const conference: Conference = {
    id: 'rivf', name: 'RIVF 2026', description: '', website: '', deadline: null, maxPages: null,
    templateId: 'article', templateName: 'Article', templateContent: '', inviteCode: 'conf-code',
    advisor: { id: 'advisor', name: 'Thầy A', email: 'thay@uit.edu.vn' },
    createdBy: { id: 'admin', name: 'Admin', email: 'admin@example.com' },
    reviewers: [{ accountId: 'advisor', name: 'Thầy A', email: 'thay@uit.edu.vn' }],
    memberEmails: [SELF, 'sv2@gm.uit.edu.vn', 'sv3@gm.uit.edu.vn'], createdAt: '2026-11-01T00:00:00Z',
};
const group = (id: string, name: string, memberEmails: string[]): ConferenceGroup => ({
    id, conferenceId: 'rivf', name, memberEmails, inviteCode: `code-${id}`, createdAt: '2026-11-01T00:00:00Z',
});
const paper = (id: string, groupId: string, status: PaperStatus, title = `Bài ${id}`): Paper => ({
    id, conferenceId: 'rivf', groupId, projectId: `project-${id}`, title, groupName: groupId, memberEmails: [],
    status, versions: [], comments: [], history: [], approvedVersionId: null, reviews: [], externalSubmissions: [],
    createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z',
});

describe('ConferenceDetailPage', () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderPage = async (detail: Omit<ConferenceDetailRes, 'conference'>) => {
        useAuthStore.setState({ user: { id: 'u', first_name: 'An', last_name: 'Nguyễn',
            email: detail.currentUserRole === 'advisor' ? 'thay@uit.edu.vn' : SELF,
            role: detail.currentUserRole === 'admin' ? 'admin' : 'user',
            academicRole: detail.currentUserRole === 'advisor' ? 'advisor' : 'student' } });
        vi.mocked(conferenceService.get).mockResolvedValue({ conference, ...detail });
        await act(async () => root.render(createElement(ConferenceDetailPage, { conferenceId: 'rivf' })));
    };
    const text = () => container.textContent ?? '';
    const button = (label: string) =>
        [...document.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.trim() === label)!;
    // A pointer click has a click count; element.click() would look like a key press.
    const pointerClick = (element: Element) =>
        act(async () => element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
    const openMenu = async (label: string) => {
        await pointerClick(container.querySelector(`button[aria-label="${label}"]`)!);
        return [...document.querySelectorAll<HTMLButtonElement>(`[role="menu"][aria-label="${label}"] [role="menuitem"]`)];
    };

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        push.mockReset();
        // Set per test: the config restores mocks after each one.
        vi.mocked(editorService.getProject).mockResolvedValue({ currentUserRole: 'owner' } as Awaited<ReturnType<typeof editorService.getProject>>);
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        useAuthStore.setState({ user: null });
        vi.unstubAllGlobals();
    });

    describe('for a student', () => {
        const mine = group('g1', 'Nhóm A', [SELF, 'sv2@gm.uit.edu.vn']);

        it('shows their group with its papers; a row opens the editor', async () => {
            await renderPage({ groups: [mine], papers: [paper('p1', 'g1', 'draft')], ungroupedEmails: ['sv3@gm.uit.edu.vn'], currentUserRole: 'student' });

            expect(container.querySelector('main h1')?.textContent).toBe(conference.name);
            expect(container.querySelector('header')?.textContent).not.toContain(conference.name);
            expect(text()).toContain('Your group');
            expect(button('Add paper')).toBeUndefined();
            expect(button('Add a paper')).toBeUndefined();
            expect(text()).toContain('Nhóm A');
            expect(text()).toContain('sv2@gm.uit.edu.vn');
            expect(text()).not.toContain('Open the editor');

            await act(async () => container.querySelector('tbody tr td:nth-child(3)')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
            expect(push).toHaveBeenCalledWith('/editor/project-p1');
        });

        it('manages its paper and can leave, while Admin manages membership', async () => {
            await renderPage({ groups: [mine], papers: [paper('p1', 'g1', 'approved')], ungroupedEmails: ['sv3@gm.uit.edu.vn'], currentUserRole: 'student' });

            const items = await openMenu('Options for Bài p1');
            expect(items.map((item) => item.textContent)).toEqual(['Rename paper', 'Share project', 'Remove from conference']);
            expect(items[2].disabled).toBe(true);
            expect(items).not.toContain(document.activeElement);

            expect(button('Add members')).toBeUndefined();
            const groupItems = await openMenu('Options for Nhóm A');
            expect(groupItems.map((item) => item.textContent)).toEqual(['Leave group']);
        });

        it.each([
            ['draft', false], ['submitted', true], ['changes_requested', true], ['completed', true],
        ] as const)('can withdraw its paper only before submitting it: %s', async (status, kept) => {
            await renderPage({ groups: [mine], papers: [paper('p1', 'g1', status)], ungroupedEmails: [], currentUserRole: 'student' });
            const items = await openMenu('Options for Bài p1');
            expect(items[2].disabled).toBe(kept);
        });

        it('explains how to get into a group when they have none', async () => {
            await renderPage({ groups: [], papers: [], ungroupedEmails: [SELF], currentUserRole: 'student' });

            expect(text()).toContain('You are not in a group in this conference');
            expect(text()).not.toContain('Add paper');
        });

        it('offers the first paper when the group is still empty', async () => {
            await renderPage({ groups: [mine], papers: [], ungroupedEmails: [], currentUserRole: 'student' });
            expect(button('Add paper')).toBeDefined();
            expect(button('Add a paper')).toBeDefined();
        });
    });

    describe('for the advisor', () => {
        const groups = [
            group('g1', 'Nhóm A', ['sv1@gm.uit.edu.vn']),
            group('g2', 'Nhóm B', ['sv2@gm.uit.edu.vn']),
            group('g3', 'Nhóm C', []),
            group('g4', 'Nhóm D', ['sv3@gm.uit.edu.vn']),
        ];
        const papers = [
            paper('p1', 'g1', 'draft'),
            paper('p2', 'g2', 'submitted', 'Bài chờ duyệt'),
            paper('p3', 'g4', 'changes_requested', 'Bài cần sửa'),
            paper('p4', 'g4', 'approved'),
        ];
        const render = () => renderPage({ groups, papers, ungroupedEmails: [], currentUserRole: 'advisor' });
        // Each group's open/close toggle controls its body; "…" menus also carry aria-expanded.
        const groupToggles = () => [...container.querySelectorAll<HTMLButtonElement>('button[aria-controls^="group-"]')];
        const sectionNames = () => groupToggles().map((toggle) => toggle.querySelector('.font-bold')?.textContent);

        it('lists groups most pressing first, opening only those awaiting review', async () => {
            await render();

            expect(text()).toContain('4 groups · 4 papers · 1 awaiting review');
            expect(sectionNames()).toEqual(['Nhóm B', 'Nhóm D', 'Nhóm A', 'Nhóm C']);
            const toggles = groupToggles();
            expect(toggles.map((toggle) => toggle.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false', 'false']);
            expect(text()).toContain('Bài chờ duyệt');
            expect(text()).not.toContain('Bài cần sửa');

            await act(async () => toggles[1].click());
            expect(text()).toContain('Bài cần sửa');
        });

        it('narrows to groups with matching papers by status or search', async () => {
            await render();

            await act(async () => button('Changes requested (1)').click());
            expect(sectionNames()).toEqual(['Nhóm D']);
            expect(text()).toContain('Bài cần sửa');
            expect(text()).not.toContain('Bài p4');

            await act(async () => button('All (4)').click());
            const search = container.querySelector<HTMLInputElement>('input[aria-label="Search groups or papers"]')!;
            await act(async () => {
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'sv1@');
                search.dispatchEvent(new Event('input', { bubbles: true }));
            });
            expect(sectionNames()).toEqual(['Nhóm A']);
        });

        it('opens the review page without group management controls', async () => {
            await render();
            await act(async () => container.querySelector('tbody tr')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
            expect(push).toHaveBeenCalledWith('/conferences/rivf/papers/p2');
            expect(button('Group link')).toBeUndefined();
            expect(container.querySelector('button[aria-label="Options for Nhóm B"]')).toBeNull();
        });

        it('lets Admin manage each group', async () => {
            const writeText = vi.fn().mockResolvedValue(undefined);
            vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
            vi.mocked(conferenceService.remindGroup).mockResolvedValue({ notified: 1 });
            await renderPage({ groups, papers, ungroupedEmails: [], currentUserRole: 'admin' });

            await act(async () => container.querySelector('tbody tr')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
            expect(push).toHaveBeenCalledWith('/conferences/rivf/papers/p2');

            await act(async () => button('Group link').click());
            expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/conferences/join/code-g2`);

            const items = await openMenu('Options for Nhóm B');
            expect(items.map((item) => item.textContent)).toEqual([
                'Add members', 'Rename group', 'Remind group', 'New group link', 'Delete group',
            ]);
            expect(items[4].disabled).toBe(true);
            await act(async () => items[2].click());
            expect(conferenceService.remindGroup).toHaveBeenCalledWith('rivf', 'g2');
            expect(text()).toContain('Sent a reminder to Nhóm B.');
        });
    });
});

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/useAuthStore';
import type { IUser } from '@/types/base.type';
import { conferenceService } from '../services/conference.service';
import type { ConferenceSummary } from '../types/conference.type';
import ConferenceListPage from './ConferenceListPage';
import { AdminConferenceWorkspace } from './ConferenceWorkspace';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('next/link', async () => {
    const { createElement: h } = await import('react');
    return { default: (props: Record<string, unknown>) => h('a', props) };
});
vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('./ConferenceSettingsDialog', async () => {
    const { createElement: h } = await import('react');
    return {
        // Stands in for the real dialog: shows what it was opened on and can report a save.
        ConferenceSettingsDialog: ({
            conference,
            onSaved,
        }: {
            conference?: ConferenceSummary;
            onSaved?: (saved: ConferenceSummary) => void;
        }) =>
            h(
                'button',
                {
                    'data-testid': 'settings-dialog',
                    onClick: () => conference && onSaved?.({ ...conference, name: 'Edited name' }),
                },
                conference?.name ?? 'new'
            ),
    };
});
vi.mock('../services/conference.service', () => ({ conferenceService: { list: vi.fn(), remove: vi.fn() } }));

const account = (overrides: Partial<IUser>): IUser => ({
    id: '1',
    first_name: 'Test',
    last_name: 'User',
    email: 'test@example.com',
    role: 'user',
    ...overrides,
});

describe('ConferenceListPage create button', () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderPage = async (user: IUser, conferences: ConferenceSummary[] = []) => {
        useAuthStore.setState({ user });
        vi.mocked(conferenceService.list).mockResolvedValue({ conferences } as Awaited<ReturnType<typeof conferenceService.list>>);
        await act(async () => root.render(createElement(ConferenceListPage)));
    };

    const createButtons = () =>
        [...container.querySelectorAll('button')].filter((button) => button.textContent?.includes('New conference'));

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

    it.each([
        ['an admin', account({ role: 'admin' })],
    ])('shows %s one create button when there are no conferences', async (_, user) => {
        await renderPage(user);

        expect(container.textContent).toContain('No conferences yet');
        expect(createButtons()).toHaveLength(1);
    });

    it('tells a student how to join instead of offering to create one', async () => {
        await renderPage(account({ academicRole: 'student' }));

        expect(container.querySelector('main h1')?.textContent).toBe('Conferences');
        expect(container.querySelector('header')?.textContent).not.toContain('Conferences');
        expect(container.querySelector('main')?.textContent).not.toContain('FTISU Research Lab');
        expect(createButtons()).toHaveLength(0);
        expect(container.textContent).toContain('administrator’s invitation');
    });

    it('does not show the invitation note to someone who can create', async () => {
        await renderPage(account({ role: 'admin' }));

        expect(container.textContent).not.toContain('You need a lecturer’s invitation');
    });
});

describe('ConferenceListPage search and pagination', () => {
    let container: HTMLDivElement;
    let root: Root;

    const conference = (index: number, name = `Hội nghị ${index}`, advisorName = 'Thầy Minh') =>
        ({
            id: `c${index}`,
            name,
            description: '',
            deadline: null,
            advisor: { id: 'a', name: advisorName, email: 'a@example.com' },
            createdBy: { id: 'admin', name: 'Admin', email: 'admin@example.com' },
            reviewers: [{ accountId: 'a', name: advisorName, email: 'a@example.com' }],
            memberEmails: [],
            paperCount: 0,
            pendingCount: 0,
            approvedCount: 0,
            currentUserRole: 'student',
        }) as unknown as ConferenceSummary;

    const manyConferences = (count: number) => Array.from({ length: count }, (_, index) => conference(index + 1));

    const renderPage = async (conferences: ConferenceSummary[], administration = false) => {
        useAuthStore.setState({ user: account({ role: administration ? 'admin' : 'user' }) });
        vi.mocked(conferenceService.list).mockResolvedValue({ conferences } as Awaited<ReturnType<typeof conferenceService.list>>);
        await act(async () => root.render(administration
            ? createElement(AdminConferenceWorkspace, null, createElement(ConferenceListPage))
            : createElement(ConferenceListPage)));
    };

    it('keeps conference management in the Admin console without adding a user header or main landmark', async () => {
        await renderPage([conference(1)], true);

        expect(container.querySelector('h1')?.textContent).toBe('Conference management');
        expect(container.querySelector('h2 a')?.getAttribute('href')).toBe('/admin/conferences/c1');
        expect(container.querySelector('header')).toBeNull();
        expect(container.querySelector('main')).toBeNull();
        expect(container.textContent).toContain('New conference');
    });

    const cardNames = () => [...container.querySelectorAll('h2')].map((heading) => heading.textContent);
    const searchField = () => container.querySelector<HTMLInputElement>('input[type="search"]');
    const currentPage = () => container.querySelector('button[aria-current="page"]')?.textContent;
    const goToPage = (label: string) =>
        act(async () => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click());

    const search = (value: string) =>
        act(async () => {
            const field = searchField();
            if (!field) throw new Error('Search field not found');
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, value);
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });

    // jsdom has no Element.scrollTo; the page scrolls its own frame, not the window.
    const frameScrollTo = vi.fn();

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        frameScrollTo.mockReset();
        HTMLElement.prototype.scrollTo = frameScrollTo;
        vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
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

    it('shows twelve conferences a page', async () => {
        await renderPage(manyConferences(13));

        expect(cardNames()).toHaveLength(12);
        expect(currentPage()).toBe('1');

        await goToPage('Page 2');

        expect(cardNames()).toEqual(['Hội nghị 13']);
        // Back to the top of the frame below the header, which the window does not scroll.
        expect(frameScrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
        expect(frameScrollTo.mock.contexts[0]).toBe(container.querySelector('header + .overflow-y-auto'));
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('still shows page 1 when everything fits', async () => {
        await renderPage(manyConferences(12));

        expect(cardNames()).toHaveLength(12);
        expect(container.querySelectorAll('nav[aria-label="Pagination"] button')).toHaveLength(1);
    });

    it('finds a conference by name without needing accents', async () => {
        await renderPage([conference(1, 'Hội nghị RIVF'), conference(2, 'Đại hội ICCE')]);

        await search('hoi nghi');
        expect(cardNames()).toEqual(['Hội nghị RIVF']);

        await search('dai hoi');
        expect(cardNames()).toEqual(['Đại hội ICCE']);
    });

    it('finds a conference by its advisor', async () => {
        await renderPage([conference(1, 'RIVF', 'Cô Thảo'), conference(2, 'ICCE', 'Thầy Minh')]);

        await search('co thao');

        expect(cardNames()).toEqual(['RIVF']);
    });

    it('goes back to page 1 when the search changes', async () => {
        await renderPage(manyConferences(30));
        await goToPage('Page 3');
        expect(currentPage()).toBe('3');

        await search('hội nghị');

        expect(currentPage()).toBe('1');
    });

    it('explains an empty search apart from an empty account, and keeps the field to fix it', async () => {
        await renderPage(manyConferences(3));

        await search('không có gì khớp');

        expect(container.textContent).toContain('No conferences match');
        expect(container.textContent).not.toContain('No conferences yet');
        expect(container.querySelector('nav[aria-label="Pagination"]')).toBeNull();
        expect(searchField()).not.toBeNull();
    });

    it('offers no search on an account with no conferences', async () => {
        await renderPage([]);

        expect(searchField()).toBeNull();
        expect(container.textContent).toContain('No conferences yet');
    });

    describe('edit and delete', () => {
        const advised = (index: number, name = `Hội nghị ${index}`) =>
            ({ ...conference(index, name), currentUserRole: 'admin', paperCount: 7 }) as ConferenceSummary;

        const action = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
        const click = (button: HTMLElement | null) => act(async () => button?.click());
        const openMenu = (name: string) => click(action(`Options for ${name}`));
        const press = (key: string) =>
            act(async () => {
                document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            });

        it('tucks both actions into a menu on the card, outside the card link', async () => {
            await renderPage([advised(1)]);

            expect(action('Edit Hội nghị 1')).toBeNull();
            expect(action('Delete Hội nghị 1')).toBeNull();

            await openMenu('Hội nghị 1');

            expect(action('Options for Hội nghị 1')?.getAttribute('aria-expanded')).toBe('true');
            expect(action('Edit Hội nghị 1')?.getAttribute('role')).toBe('menuitem');
            expect(action('Delete Hội nghị 1')?.getAttribute('role')).toBe('menuitem');
            expect(action('Edit Hội nghị 1')?.closest('a')).toBeNull();
            expect(container.querySelector('article a')?.getAttribute('href')).toBe('/conferences/c1');
        });

        it('does not offer the menu to a student', async () => {
            await renderPage([conference(1)]);

            expect(action('Options for Hội nghị 1')).toBeNull();
        });

        it('opens one card menu without touching the others', async () => {
            await renderPage([advised(1), advised(2)]);

            await openMenu('Hội nghị 2');

            expect(action('Edit Hội nghị 2')).not.toBeNull();
            expect(action('Edit Hội nghị 1')).toBeNull();
        });

        it('moves focus into the menu and through it with the arrow keys', async () => {
            await renderPage([advised(1)]);

            await openMenu('Hội nghị 1');
            expect(document.activeElement).toBe(action('Edit Hội nghị 1'));

            await press('ArrowDown');
            expect(document.activeElement).toBe(action('Delete Hội nghị 1'));

            await press('ArrowDown');
            expect(document.activeElement).toBe(action('Edit Hội nghị 1'));
        });

        it('highlights an item for hover and keyboard focus, not for the focus it gets on opening', async () => {
            await renderPage([advised(1)]);

            await openMenu('Hội nghị 1');

            for (const label of ['Edit Hội nghị 1', 'Delete Hội nghị 1']) {
                const classes = action(label)?.className ?? '';
                expect(classes).toContain('hover:bg-');
                expect(classes).toContain('focus-visible:bg-');
                expect(classes).not.toMatch(/(^|\s)focus:/);
            }
        });

        it('closes on Escape and returns focus to the button', async () => {
            await renderPage([advised(1)]);
            await openMenu('Hội nghị 1');

            await press('Escape');

            expect(action('Edit Hội nghị 1')).toBeNull();
            expect(document.activeElement).toBe(action('Options for Hội nghị 1'));
        });

        it('closes when clicking elsewhere', async () => {
            await renderPage([advised(1)]);
            await openMenu('Hội nghị 1');

            await act(async () => {
                document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            });

            expect(action('Edit Hội nghị 1')).toBeNull();
        });

        it('opens the settings on that conference and shows the saved name, keeping its counts', async () => {
            await renderPage([advised(1), advised(2)]);

            await openMenu('Hội nghị 2');
            await click(action('Edit Hội nghị 2'));
            expect(action('Edit Hội nghị 2')).toBeNull();
            const dialog = container.querySelector<HTMLButtonElement>('[data-testid="settings-dialog"]');
            expect(dialog?.textContent).toBe('Hội nghị 2');

            await click(dialog);

            expect(cardNames()).toEqual(['Hội nghị 1', 'Edited name']);
            expect(container.querySelectorAll('article')[1].textContent).toContain('7');
        });

        const popup = () => document.querySelector('[role="alertdialog"]');
        const popupButton = (label: string) =>
            [...(popup()?.querySelectorAll('button') ?? [])].find((button) => button.textContent === label) ?? null;
        const askToDelete = async (name: string) => {
            await openMenu(name);
            await click(action(`Delete ${name}`));
        };
        const confirmDelete = async (name: string) => {
            await askToDelete(name);
            await click(popupButton('Delete conference'));
        };

        it('asks in a popup that names the conference, and does not use the browser dialog', async () => {
            const browserDialog = vi.spyOn(window, 'confirm');
            await renderPage([advised(1)]);

            await askToDelete('Hội nghị 1');

            expect(popup()?.textContent).toContain('Delete conference?');
            expect(popup()?.textContent).toContain('Hội nghị 1');
            expect(popup()?.textContent).toContain('cannot be undone');
            expect(browserDialog).not.toHaveBeenCalled();
            expect(conferenceService.remove).not.toHaveBeenCalled();
        });

        it('deletes only after confirming, and takes the card away', async () => {
            vi.mocked(conferenceService.remove).mockResolvedValue({});
            await renderPage([advised(1), advised(2)]);

            await confirmDelete('Hội nghị 1');

            expect(conferenceService.remove).toHaveBeenCalledWith('c1');
            expect(cardNames()).toEqual(['Hội nghị 2']);
            expect(popup()).toBeNull();
        });

        it('keeps the card when the confirmation is declined', async () => {
            await renderPage([advised(1)]);

            await askToDelete('Hội nghị 1');
            await click(popupButton('Cancel'));

            expect(conferenceService.remove).not.toHaveBeenCalled();
            expect(cardNames()).toEqual(['Hội nghị 1']);
            expect(popup()).toBeNull();
        });

        it('keeps the card and reports the error when the delete fails', async () => {
            vi.mocked(conferenceService.remove).mockRejectedValue(new Error('Only an administrator can delete a conference.'));
            await renderPage([advised(1)]);

            await confirmDelete('Hội nghị 1');

            expect(cardNames()).toEqual(['Hội nghị 1']);
            expect(container.textContent).toContain('Only an administrator can delete a conference.');
            expect(action('Options for Hội nghị 1')?.disabled).toBe(false);
        });

        it('falls back to the previous page when the last card on the last page is deleted', async () => {
            vi.mocked(conferenceService.remove).mockResolvedValue({});
            await renderPage(Array.from({ length: 13 }, (_, index) => advised(index + 1)));
            await goToPage('Page 2');

            await confirmDelete('Hội nghị 13');

            expect(currentPage()).toBe('1');
            expect(cardNames()).toHaveLength(12);
        });
    });
});

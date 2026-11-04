import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/useAuthStore';
import type { IUser } from '@/types/base.type';
import { conferenceService } from '../services/conference.service';
import type { ConferenceSummary } from '../types/conference.type';
import ConferenceListPage from './ConferenceListPage';

vi.mock('next/link', async () => {
    const { createElement: h } = await import('react');
    return { default: (props: Record<string, unknown>) => h('a', props) };
});
vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('./ConferenceSettingsDialog', () => ({ ConferenceSettingsDialog: () => null }));
vi.mock('../services/conference.service', () => ({ conferenceService: { list: vi.fn() } }));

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
        [...container.querySelectorAll('button')].filter((button) => button.textContent?.includes('Tạo hội nghị'));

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
        ['an advisor', account({ academicRole: 'advisor' })],
    ])('shows %s one create button when there are no conferences', async (_, user) => {
        await renderPage(user);

        expect(container.textContent).toContain('Chưa có hội nghị nào');
        expect(createButtons()).toHaveLength(1);
    });

    it('tells a student how to join instead of offering to create one', async () => {
        await renderPage(account({ academicRole: 'student' }));

        expect(createButtons()).toHaveLength(0);
        expect(container.textContent).toContain('Bạn cần được giảng viên mời');
    });

    it('does not show the invitation note to someone who can create', async () => {
        await renderPage(account({ role: 'admin' }));

        expect(container.textContent).not.toContain('Bạn cần được giảng viên mời');
    });
});

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACK_TO_CONFERENCES, ConferenceHeader } from './ConferenceHeader';
import { useAuthStore } from '@/stores/useAuthStore';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('next/link', async () => {
    const { createElement: h } = await import('react');
    return { default: (props: Record<string, unknown>) => h('a', props) };
});
vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }));

describe('ConferenceHeader', () => {
    let container: HTMLDivElement;
    let root: Root;

    const links = () => [...container.querySelectorAll('header a')];

    beforeEach(() => {
        useAuthStore.setState({ user: null });
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        useAuthStore.setState({ user: null });
        container.remove();
        vi.unstubAllGlobals();
    });

    it('shows the signed-in profile and updates it from the shared account store', async () => {
        useAuthStore.setState({ user: { id: 'u1', first_name: 'Minh', last_name: 'Nguyen', email: 'minh@example.com', role: 'user' } });
        await act(async () => root.render(createElement(ConferenceHeader)));
        const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
        expect(trigger.textContent).toContain('Minh Nguyen');
        expect(trigger.textContent).toContain('User');
        await act(async () => trigger.click());
        expect(container.querySelector('a[href="/profile"]')?.textContent).toContain('Profile');
        expect(container.querySelector('a[href="/profile#password"]')?.textContent).toContain('Change password');
        expect(container.querySelector('a[href="/auth/forgot-password"]')).toBeNull();
        expect(container.querySelector('[role="menu"]')?.textContent).toContain('Sign out');
        expect(container.querySelector('[role="menu"]')?.textContent).toContain('minh@example.com');
        await act(async () => useAuthStore.setState({ user: { ...useAuthStore.getState().user!, first_name: 'An' } }));
        expect(trigger.textContent).toContain('An Nguyen');
        await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
        expect(container.querySelector('[role="menu"]')).toBeNull();
    });

    it('goes back to the project dashboard from the conference list', async () => {
        await act(async () => root.render(createElement(ConferenceHeader)));

        expect(links().map((link) => link.getAttribute('href'))).toEqual(['/dashboard']);
        expect(links()[0].getAttribute('aria-label')).toBe('Back to projects');
        expect(links()[0].textContent).toBe('');
        expect(container.querySelector('h1')).toBeNull();
    });

    it('offers only the back button for moving up, with no breadcrumb trail', async () => {
        await act(async () =>
            root.render(
                createElement(ConferenceHeader, {
                    back: { href: '/conferences/c1', label: 'Back to the conference' },
                })
            )
        );

        expect(links().map((link) => link.getAttribute('href'))).toEqual(['/conferences/c1']);
        expect(container.querySelector('nav')).toBeNull();
        expect(links()[0].textContent).toBe('');
    });

    it('labels the icon-only back button for screen readers and its tooltip', async () => {
        await act(async () => root.render(createElement(ConferenceHeader, { back: BACK_TO_CONFERENCES })));

        expect(links()[0].getAttribute('aria-label')).toBe('Back to conferences');
        expect(links()[0].getAttribute('title')).toBe('Back to conferences');
        expect(links()[0].textContent).toBe('');
    });
});

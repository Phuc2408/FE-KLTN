import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACK_TO_CONFERENCES, ConferenceHeader } from './ConferenceHeader';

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
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('goes back to the project dashboard from the conference list', async () => {
        await act(async () => root.render(createElement(ConferenceHeader)));

        expect(links().map((link) => link.getAttribute('href'))).toEqual(['/dashboard']);
        expect(links()[0].getAttribute('aria-label')).toBe('Quay lại Dự án');
        expect(container.textContent).toContain('Hội nghị');
    });

    it('offers only the back button for moving up, with no breadcrumb trail', async () => {
        await act(async () =>
            root.render(
                createElement(ConferenceHeader, {
                    title: 'Bài báo A',
                    subtitle: 'RIVF 2026',
                    back: { href: '/conferences/c1', label: 'Quay lại hội nghị' },
                })
            )
        );

        expect(links().map((link) => link.getAttribute('href'))).toEqual(['/conferences/c1']);
        expect(container.querySelector('nav')).toBeNull();
        expect(container.textContent).toContain('Bài báo A');
        expect(container.textContent).toContain('RIVF 2026');
    });

    it('names the back link for screen readers, since it has no text', async () => {
        await act(async () => root.render(createElement(ConferenceHeader, { back: BACK_TO_CONFERENCES })));

        expect(links()[0].getAttribute('aria-label')).toBe('Quay lại danh sách hội nghị');
        expect(links()[0].textContent).toBe('');
    });
});

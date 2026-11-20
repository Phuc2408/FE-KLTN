import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReviewerList } from './ReviewerList';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const people = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ name: `Lecturer ${index + 1}`, email: `gv${index + 1}@uit.edu.vn` }));

describe('ReviewerList', () => {
    let container: HTMLDivElement;
    let root: Root;

    const render = async (reviewers: { name: string; email: string }[]) => {
        await act(async () => root.render(createElement(ReviewerList, { reviewers })));
    };

    beforeEach(() => {
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('lists up to three reviewers without a count', async () => {
        await render(people(3));
        expect(container.textContent).toBe('Lecturer 1, Lecturer 2, Lecturer 3');
    });

    it('shows the first three and how many more, with everyone in the tooltip', async () => {
        await render(people(6));

        expect(container.textContent).toBe('Lecturer 1, Lecturer 2, Lecturer 3+3');
        expect(container.querySelector('[aria-label="and 3 more"]')).not.toBeNull();
        expect(container.firstElementChild?.getAttribute('title')).toBe(people(6).map((person) => person.name).join(', '));
    });

    it('falls back to the email and says when nobody is assigned', async () => {
        await render([{ name: '', email: 'gv@uit.edu.vn' }]);
        expect(container.textContent).toBe('gv@uit.edu.vn');

        await render([]);
        expect(container.textContent).toBe('Not assigned');
    });
});

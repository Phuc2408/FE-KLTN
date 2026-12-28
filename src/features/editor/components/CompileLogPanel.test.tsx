import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseLatexLog } from '../utils/parseLatexLog';
import type { LatexFix } from '../utils/latexQuickFix';
import CompileLogPanel from './CompileLogPanel';

const RAW = [
    '(./main.tex',
    'LaTeX Warning: No \\author given.',
    '',
    './chapters/intro.tex:12: Undefined control sequence.',
    'l.12 \\foo',
    '         bar',
].join('\n');

describe('compile log panel', () => {
    let container: HTMLDivElement;
    let root: Root;
    const onOpenEntry = vi.fn();
    const onApplyFix = vi.fn(() => true);
    const scrollIntoView = vi.fn();

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        Element.prototype.scrollIntoView = scrollIntoView;
        container = document.createElement('div');
        document.body.appendChild(container);
        // The panel keeps room for the editor above it, so it needs a tall parent.
        Object.defineProperty(container, 'clientHeight', { value: 800 });
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    const render = (rawLog: string, fixes = new Map<number, LatexFix>()) => act(async () => root.render(createElement(CompileLogPanel, {
        entries: parseLatexLog(rawLog),
        rawLog,
        canOpenEntry: (entry) => Boolean(entry.line),
        onOpenEntry,
        fixes,
        onApplyFix,
        onClose: vi.fn(),
    })));
    const click = (button: Element | undefined | null) => act(async () => (button as HTMLButtonElement).click());
    const button = (text: string) =>
        [...container.querySelectorAll('button')].find((item) => item.textContent?.trim() === text);
    const rows = () => [...container.querySelectorAll('li')];

    it('lists errors before warnings and opens the entry clicked', async () => {
        await render(RAW);
        expect(rows()).toHaveLength(2);
        expect(rows()[0].textContent).toContain('Undefined control sequence');
        expect(rows()[0].textContent).toContain('chapters/intro.tex');

        await click(rows()[0].querySelector('button'));
        expect(onOpenEntry).toHaveBeenCalledWith(expect.objectContaining({ file: 'chapters/intro.tex', line: 12 }));
        expect(rows()[1].querySelector('button')!.disabled).toBe(true);
    });

    it('offers a fix, and says to compile again once it is applied', async () => {
        onApplyFix.mockReturnValue(true);
        const fix = { edits: [], line: 12, before: '\\foobar', after: '\\foo' };
        await render(RAW, new Map([[2, fix]]));
        expect(rows()[0].querySelector('del')!.textContent).toBe('- \\foobar');
        expect(rows()[1].querySelector('ins')).toBeNull();

        await click(button('Apply'));
        expect(onApplyFix).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
        await render(RAW);
        expect(rows()[0].querySelector('[role="status"]')).not.toBeNull();
    });

    it('filters by severity, and shows everything again on a second click', async () => {
        await render(RAW);
        const warnings = container.querySelectorAll('[aria-pressed]')[1];
        await click(warnings);
        expect(rows()).toHaveLength(1);
        expect(rows()[0].textContent).toContain('No \\author given');
        await click(warnings);
        expect(rows()).toHaveLength(2);
    });

    it('scrolls to an entry in the raw log', async () => {
        await render(RAW);
        await click(rows()[0].querySelectorAll('button')[1]);
        expect(container.querySelector('pre')!.textContent).toContain('l.12 \\foo');
        expect((scrollIntoView.mock.contexts[0] as Element).textContent)
            .toBe('./chapters/intro.tex:12: Undefined control sequence.');
    });

    it('shows the raw text when nothing could be read from it, and copies it', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
        await render('Could not send the compile request.');
        expect(container.querySelector('pre')!.textContent).toBe('Could not send the compile request.');
        await click(button('Copy log') ?? button('Chép log'));
        expect(writeText).toHaveBeenCalledWith('Could not send the compile request.');
    });
});

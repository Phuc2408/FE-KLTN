import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { EditorView } from '@codemirror/view';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import CodeEditor from './CodeEditor';

const SENTENCE = 'We did a lot of things.';
const SOURCE = `First line.\n${SENTENCE}\nLast line.`;

describe('academic marks in the code editor', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
        Range.prototype.getBoundingClientRect = () => new DOMRect();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        useAcademicMarksStore.getState().clear();
        useAcademicMarksStore.getState().setOpenNode(null);
        container.remove();
        vi.unstubAllGlobals();
    });

    const render = (props: Partial<Parameters<typeof CodeEditor>[0]> = {}) =>
        act(async () => root.render(createElement(CodeEditor, { code: SOURCE, onChange: vi.fn(), ...props })));
    const selected = () => {
        const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
        const { from, to } = view.state.selection.main;
        return view.state.sliceDoc(from, to);
    };
    const publish = (text = SENTENCE) => {
        const store = useAcademicMarksStore.getState();
        store.publish(store.startRun(), [{ key: 'a', from: SOURCE.indexOf(SENTENCE), to: 0, text, line: 2 }], ['a']);
    };
    const reveal = () => act(async () => useAcademicMarksStore.getState().revealMark('a'));

    it('selects the sentence of a card', async () => {
        await render();
        await act(async () => publish());
        await reveal();
        expect(selected()).toBe(SENTENCE);
    });

    it('still does once the editor was rebuilt for a realtime room', async () => {
        await render();
        const document = new Y.Doc();
        const text = document.getText('t');
        text.insert(0, SOURCE);
        await render({ collaboration: { text, awareness: new Awareness(document), undoManager: new Y.UndoManager(text) } });
        await act(async () => publish());
        await reveal();
        expect(container.querySelector('.cm-academic-mark')?.textContent).toBe(SENTENCE);
        expect(selected()).toBe(SENTENCE);
    });

    it('waits for the right file and its text, then shows the sentence once', async () => {
        useAcademicMarksStore.getState().setOpenNode('main');
        await render({ nodeId: 'other', code: 'Another file.' });
        await act(async () => publish());
        await reveal();
        expect(selected()).toBe('');

        await render({ key: 'main', nodeId: 'main', code: 'Another file.', isTextShown: false } as never);
        expect(selected()).toBe('');
        await render({ key: 'main', nodeId: 'main' } as never);
        expect(selected()).toBe(SENTENCE);
        expect(useAcademicMarksStore.getState().reveal).toBeNull();
    });
});

import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    academicMarks,
    addAcademicMarks,
    findAcademicMark,
    keepAcademicMarks,
    locate,
    planInline,
    setAcademicInline,
    setAcademicMarks,
    setActiveAcademicMark,
    type InlineDetail,
} from './academicMarks';

const DOC = 'First sentence is here. Second one is way better. Third sentence stays.';
const second = { key: 'b', from: DOC.indexOf('Second'), to: DOC.indexOf('Third') - 1 };
const first = { key: 'a', from: 0, to: DOC.indexOf(' Second') };

describe('academic marks in the editor', () => {
    let view: EditorView | null = null;
    afterEach(() => {
        view?.destroy();
        view = null;
    });

    const make = (onPick = vi.fn(), onAction = vi.fn()) => {
        const parent = document.createElement('div');
        document.body.appendChild(parent);
        view = new EditorView({ parent, state: EditorState.create({ doc: DOC, extensions: [academicMarks(onPick, onAction)] }) });
        return { view, onPick, onAction };
    };

    const detail = (change: Partial<InlineDetail> = {}): InlineDetail => ({
        original: 'Second one is way better.',
        diff: [['equal', 'Second one is'], ['del', 'way'], ['ins', 'much'], ['equal', 'better.']],
        regenerating: false, canRegenerate: true, position: null, hints: [], ...change,
    });
    const texts = (selector: string) => [...view!.dom.querySelectorAll(selector)].map((node) => node.textContent);
    const press = (action: string) => view!.dom.querySelector(`[data-academic-action="${action}"]`)
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    it('draws the suggestion inside the sentence, like tracked changes, without changing the text', () => {
        const { view, onAction } = make();
        view.dispatch({ effects: [setAcademicMarks.of([first, second]), setAcademicInline.of({ enabled: true, details: { b: detail() } })] });
        expect(texts('.cm-ac-del')).toEqual(['way']);
        expect(texts('.cm-ac-ins')).toEqual(['much']);
        expect(view.state.doc.toString()).toBe(DOC);
        const keys = [...view.dom.querySelectorAll('.cm-academic-inline')].map((node) => node.getAttribute('data-academic-key'));
        expect(new Set(keys)).toEqual(new Set(['a', 'b']));                                // `a` has no suggestion to draw
        expect(view.dom.querySelectorAll('[data-academic-action="accept"]')).toHaveLength(1);
        press('accept');
        press('regenerate');
        press('dismiss');
        expect(onAction.mock.calls).toEqual([['b', 'accept'], ['b', 'regenerate'], ['b', 'dismiss']]);
    });

    it('offers to create a suggestion for a flagged sentence, and pages through several', () => {
        const { view, onAction } = make();
        view.dispatch({ effects: [setAcademicMarks.of([second]), setAcademicInline.of({ enabled: true, details: { b: detail({ diff: null }) } })] });
        expect(view.dom.querySelector('[data-academic-action="accept"]')).toBeNull();
        expect(view.dom.querySelector('[data-academic-action="regenerate"]')?.textContent).toBe('Get a suggestion');
        view.dispatch({ effects: setAcademicInline.of({ enabled: true, details: { b: detail({ position: '2/3', regenerating: true }) } }) });
        expect(view.dom.querySelector('.cm-ac-position')?.textContent).toBe('2/3');
        expect((view.dom.querySelector('[data-academic-action="accept"]') as HTMLButtonElement).disabled).toBe(true);
        view.dispatch({ effects: setAcademicInline.of({ enabled: true, details: { b: detail({ position: '2/3' }) } }) });
        press('prev');
        expect(onAction).toHaveBeenCalledWith('b', 'prev');
    });

    it('keeps only the highlight once the sentence was edited, and goes back to plain marks when turned off', () => {
        const { view } = make();
        view.dispatch({ effects: [setAcademicMarks.of([second]), setAcademicInline.of({ enabled: true, details: { b: detail() } })] });
        const way = DOC.indexOf('way');
        view.dispatch({ changes: { from: way, to: way + 3, insert: 'far' } });
        expect(view.dom.querySelector('.cm-ac-del')).toBeNull();
        expect(view.dom.querySelector('[data-academic-action]')).toBeNull();
        expect(view.dom.querySelector('.cm-academic-inline')?.textContent).toBe('Second one is far better.');
        view.dispatch({ effects: setAcademicInline.of({ enabled: false, details: {} }) });
        expect(view.dom.querySelectorAll('.cm-academic-mark')).toHaveLength(1);
        expect(view.dom.querySelector('.cm-academic-inline')).toBeNull();
    });

    it('places a word diff on the sentence, or gives up when the diff does not fit it', () => {
        expect(planInline('a b c', 10, [['ins', 'X'], ['equal', 'a b'], ['del', 'c'], ['ins', 'd']])).toEqual({
            removed: [{ from: 14, to: 15 }],
            added: [{ at: 10, text: 'X', after: false }, { at: 15, text: 'd', after: true }],
        });
        expect(planInline('a b c', 0, [['equal', 'a b']])).toBeNull();
        expect(planInline('a b c', 0, [['equal', 'a z c']])).toBeNull();
    });

    it('draws the whole sentence as replaced when the diff does not fit the text', () => {
        const { view } = make();
        const odd = detail({ diff: [['equal', 'Something else entirely'], ['ins', 'new']] });
        view.dispatch({ effects: [setAcademicMarks.of([second]), setAcademicInline.of({ enabled: true, details: { b: odd } })] });
        expect(texts('.cm-ac-del')).toEqual(['Second one is way better.']);
        expect(texts('.cm-ac-ins')).toEqual(['Something else entirely new']);
    });

    it('highlights sentences and keeps them on the same text while the writer edits', () => {
        const { view } = make();
        view.dispatch({ effects: setAcademicMarks.of([first, second]) });
        expect(view.dom.querySelectorAll('.cm-academic-mark')).toHaveLength(2);
        view.dispatch({ changes: { from: 0, insert: 'New text. ' } });
        const moved = findAcademicMark(view.state, 'b');
        expect(moved && view.state.sliceDoc(moved.from, moved.to)).toBe('Second one is way better.');
    });

    it('drops handled sentences, adds new ones once and draws the active one stronger', () => {
        const { view } = make();
        view.dispatch({ effects: setAcademicMarks.of([first]) });
        view.dispatch({ effects: [addAcademicMarks.of([first, second]), setActiveAcademicMark.of('b')] });
        expect(view.dom.querySelectorAll('.cm-academic-mark')).toHaveLength(2);
        expect(view.dom.querySelector('.cm-academic-mark-active')?.textContent).toBe('Second one is way better.');
        view.dispatch({ effects: keepAcademicMarks.of(['b']) });
        expect(findAcademicMark(view.state, 'a')).toBeNull();
        expect(view.dom.querySelectorAll('.cm-academic-mark')).toHaveLength(1);
    });

    it('reports the key of a clicked sentence', () => {
        const { view, onPick } = make();
        view.dispatch({ effects: setAcademicMarks.of([second]) });
        const mark = view.dom.querySelector<HTMLElement>('[data-academic-key="b"]');
        mark?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(onPick).toHaveBeenCalledWith('b');
    });

    it('finds a sentence again when the text moved since the analysis', () => {
        expect(locate(DOC, second.from, 'Second one is way better.')).toBe(second.from);
        expect(locate(`Added. ${DOC}`, second.from, 'Second one is way better.')).toBe(second.from + 7);
        expect(locate(DOC, 0, 'Not in the document.')).toBeNull();
    });
});

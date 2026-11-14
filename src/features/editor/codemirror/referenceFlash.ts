import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

/** How long changed references stay highlighted. */
export const FLASH_MS = 4000;

const setFlash = StateEffect.define<{ from: number; to: number }[]>();
const clearFlash = StateEffect.define<null>();
const flashMark = Decoration.mark({ class: 'cm-reference-flash' });

/** Highlighted ranges, kept on the same text while the user edits around them. */
const flashField = StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(decorations, transaction) {
        let next = decorations.map(transaction.changes);
        for (const effect of transaction.effects) {
            if (effect.is(setFlash)) {
                next = Decoration.set(
                    effect.value
                        .filter(({ from, to }) => to > from)
                        .map(({ from, to }) => flashMark.range(from, to)),
                    true
                );
            }
            if (effect.is(clearFlash)) {
                next = Decoration.none;
            }
        }
        return next;
    },
    provide: (field) => EditorView.decorations.from(field),
});

const flashTheme = EditorView.baseTheme({
    '.cm-reference-flash': {
        backgroundColor: 'var(--brand-soft)',
        outline: '1px solid var(--brand-line)',
        borderRadius: '4px',
    },
});

export const referenceFlash: Extension = [flashField, flashTheme];

/** The latest flash per editor, so an earlier timer does not cut a newer one short. */
const latestFlash = new WeakMap<EditorView, number>();

/** Highlights the ranges, scrolls the first into view, and clears them after FLASH_MS. */
export function flashRanges(view: EditorView, ranges: { from: number; to: number }[]) {
    if (ranges.length === 0) {
        return;
    }

    const flash = (latestFlash.get(view) ?? 0) + 1;
    latestFlash.set(view, flash);
    view.dispatch({
        effects: [
            setFlash.of(ranges),
            EditorView.scrollIntoView(ranges[0].from, { y: 'center' }),
        ],
    });

    window.setTimeout(() => {
        // The view may be gone if another file was opened meanwhile.
        if (view.dom.isConnected && latestFlash.get(view) === flash) {
            view.dispatch({ effects: clearFlash.of(null) });
        }
    }, FLASH_MS);
}

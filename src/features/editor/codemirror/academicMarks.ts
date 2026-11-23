import { RangeSetBuilder, StateEffect, StateField, type EditorState, type Extension, type Range } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view';
import { msg } from '@/lib/i18n';
import { et } from './editorLocale';

/**
 * Highlights the sentences the academic reviewer found, in the editor itself, so the writer sees
 * where each suggestion belongs. Marks follow the text while the writer (or a collaborator) edits,
 * and a click on one reports its key so the panel can open the matching suggestion.
 *
 * In the inline view the suggestion is drawn inside the sentence, like tracked changes: words the
 * suggestion removes are struck through, words it adds appear next to them, and buttons after the
 * sentence accept it, ask for another one or dismiss it. The source text itself never changes
 * until the writer accepts.
 */

export interface MarkRange {
    key: string;
    from: number;
    to: number;
}

export type InlineDiff = Array<['equal' | 'del' | 'ins', string]>;

/** What the inline view needs to draw the suggestion of one sentence. */
export interface InlineDetail {
    /** The sentence the suggestion was made for; nothing is drawn once the text there differs. */
    original: string;
    /** Word diff from the sentence to the suggestion, or null when the sentence has no safe suggestion yet. */
    diff: InlineDiff | null;
    regenerating: boolean;
    canRegenerate: boolean;
    /** "2/3" when there are several suggestions. */
    position: string | null;
    /** Warnings and notes, shown on the ⚠ marker. */
    hints: string[];
}

export type InlineAction = 'accept' | 'regenerate' | 'dismiss' | 'prev' | 'next';

/** Replaces all marks (a new analysis). */
export const setAcademicMarks = StateEffect.define<MarkRange[]>();
/** Adds marks not already present (results arriving while the analysis runs). */
export const addAcademicMarks = StateEffect.define<MarkRange[]>();
/** Keeps only these keys (the others were accepted or dismissed). */
export const keepAcademicMarks = StateEffect.define<string[]>();
/** The mark of the suggestion the writer is looking at, drawn stronger. */
export const setActiveAcademicMark = StateEffect.define<string | null>();
/** Turns the inline (tracked changes) view on or off and gives the suggestions to draw. */
export const setAcademicInline = StateEffect.define<{ enabled: boolean; details: Record<string, InlineDetail> }>();

interface MarksValue {
    ranges: DecorationSet;
    active: string | null;
}

const markOf = (key: string, active: boolean) => Decoration.mark({
    class: active ? 'cm-academic-mark cm-academic-mark-active' : 'cm-academic-mark',
    attributes: { 'data-academic-key': key, title: et("Academic style suggestion: click to see it") },
    key,
});

function build(ranges: MarkRange[], active: string | null): DecorationSet {
    const builder = new RangeSetBuilder<Decoration>();
    for (const range of [...ranges].sort((a, b) => a.from - b.from || a.to - b.to)) {
        if (range.to > range.from) builder.add(range.from, range.to, markOf(range.key, range.key === active));
    }
    return builder.finish();
}

/** The marks of a decoration set, as key and current range. */
export function marksOf(set: DecorationSet): MarkRange[] {
    const out: MarkRange[] = [];
    const cursor = set.iter();
    while (cursor.value) {
        const key = (cursor.value.spec as { key?: string }).key;
        if (key) out.push({ key, from: cursor.from, to: cursor.to });
        cursor.next();
    }
    return out;
}

export const academicMarksField = StateField.define<MarksValue>({
    create: () => ({ ranges: Decoration.none, active: null }),
    update(value, transaction) {
        let ranges = value.ranges.map(transaction.changes);
        let active = value.active;
        let rebuild = false;
        let current = marksOf(ranges);
        for (const effect of transaction.effects) {
            if (effect.is(setAcademicMarks)) {
                current = effect.value;
                rebuild = true;
            } else if (effect.is(addAcademicMarks)) {
                const known = new Set(current.map((mark) => mark.key));
                current = [...current, ...effect.value.filter((mark) => !known.has(mark.key))];
                rebuild = true;
            } else if (effect.is(keepAcademicMarks)) {
                const keep = new Set(effect.value);
                current = current.filter((mark) => keep.has(mark.key));
                rebuild = true;
            } else if (effect.is(setActiveAcademicMark)) {
                active = effect.value;
                rebuild = true;
            }
        }
        if (rebuild) ranges = build(current, active);
        else if (ranges === value.ranges) return value;      // unchanged: the inline view need not be redrawn
        return { ranges, active };
    },
});

const academicInlineField = StateField.define<{ enabled: boolean; details: Record<string, InlineDetail> }>({
    create: () => ({ enabled: false, details: {} }),
    update(value, transaction) {
        for (const effect of transaction.effects) {
            if (effect.is(setAcademicInline)) value = effect.value;
        }
        return value;
    },
});

/** The current range of a mark, after every edit since it was placed. */
export function findAcademicMark(state: EditorState, key: string): MarkRange | null {
    return marksOf(state.field(academicMarksField, false)?.ranges ?? Decoration.none).find((mark) => mark.key === key) ?? null;
}

/**
 * Where a sentence of the analysed source is now: at its old offsets if the text there is unchanged,
 * otherwise at the occurrence of the same text closest to them, or nowhere.
 */
export function locate(doc: string, from: number, text: string): number | null {
    if (doc.slice(from, from + text.length) === text) return from;
    let best: number | null = null;
    for (let at = doc.indexOf(text); at !== -1; at = doc.indexOf(text, at + 1)) {
        if (best === null || Math.abs(at - from) < Math.abs(best - from)) best = at;
    }
    return best;
}

// ------------------------------------------------------------------ inline (tracked changes) view

interface InlinePlan {
    removed: Array<{ from: number; to: number }>;
    added: Array<{ at: number; text: string; after: boolean }>;
}

/**
 * Places a word diff on the sentence that starts at `base`: the document ranges of the removed words and the
 * positions of the added ones. Null when the diff does not describe this text word for word.
 */
export function planInline(text: string, base: number, diff: InlineDiff): InlinePlan | null {
    const words = [...text.matchAll(/\S+/g)].map((match) => ({
        text: match[0], from: base + match.index!, to: base + match.index! + match[0].length,
    }));
    const plan: InlinePlan = { removed: [], added: [] };
    let next = 0;
    for (const [op, chunk] of diff) {
        const parts = chunk.split(/\s+/).filter(Boolean);
        if (!parts.length) continue;
        if (op === 'ins') {
            plan.added.push(next > 0
                ? { at: words[next - 1].to, text: parts.join(' '), after: true }
                : { at: words[0]?.from ?? base, text: parts.join(' '), after: false });
            continue;
        }
        const span = words.slice(next, next + parts.length);
        if (span.length !== parts.length || span.some((word, index) => word.text !== parts[index])) return null;
        if (op === 'del') plan.removed.push({ from: span[0].from, to: span[span.length - 1].to });
        next += parts.length;
    }
    return next === words.length ? plan : null;
}

class AddedWords extends WidgetType {
    constructor(readonly text: string, readonly after: boolean) {
        super();
    }

    eq(other: AddedWords) {
        return other.text === this.text && other.after === this.after;
    }

    toDOM() {
        const outer = document.createElement('span');
        const words = document.createElement('span');
        words.className = 'cm-ac-ins';
        words.textContent = this.text;
        words.title = et("Added if you accept");
        if (this.after) outer.append(' ', words);
        else outer.append(words, ' ');
        return outer;
    }
}

class SentenceActions extends WidgetType {
    constructor(
        readonly key: string,
        readonly detail: InlineDetail,
        readonly onAction: (key: string, action: InlineAction) => void,
    ) {
        super();
    }

    eq(other: SentenceActions) {
        const a = this.detail;
        const b = other.detail;
        return other.key === this.key && a.diff === b.diff && a.regenerating === b.regenerating
            && a.canRegenerate === b.canRegenerate && a.position === b.position && a.hints.join('\n') === b.hints.join('\n');
    }

    toDOM() {
        const { detail } = this;
        const box = document.createElement('span');
        box.className = 'cm-ac-actions';
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', et('Suggestion for this sentence'));

        const button = (action: InlineAction, label: string, title: string, extra = '', disabled = false) => {
            const element = document.createElement('button');
            element.type = 'button';
            element.className = `cm-ac-btn ${extra}`.trim();
            element.textContent = label;
            element.title = title;
            element.setAttribute('aria-label', title);
            element.setAttribute('data-academic-action', action);
            element.disabled = disabled || detail.regenerating;
            // Keep the cursor where it is; the editor ignores events inside this widget.
            element.addEventListener('mousedown', (event) => event.preventDefault());
            element.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this.onAction(this.key, action);
            });
            box.append(element);
        };

        if (detail.hints.length) {
            const warn = document.createElement('span');
            warn.className = 'cm-ac-warn';
            warn.textContent = '⚠';
            warn.title = detail.hints.join('\n');
            warn.setAttribute('aria-label', detail.hints.join('. '));
            box.append(warn);
        }
        if (detail.regenerating) {
            const busy = document.createElement('span');
            busy.className = 'cm-ac-busy';
            busy.textContent = et("Generating…");
            box.append(busy);
        }
        if (detail.position) {
            button('prev', '‹', et("Previous suggestion"), 'cm-ac-btn-quiet');
            const position = document.createElement('span');
            position.className = 'cm-ac-position';
            position.textContent = detail.position;
            box.append(position);
            button('next', '›', et("Next suggestion"), 'cm-ac-btn-quiet');
        }
        if (detail.diff) {
            button('accept', et('✓ Accept'), et("Accept: replace the sentence in the paper with the suggestion"), 'cm-ac-btn-accept');
            button('regenerate', et('↻ Another'), detail.canRegenerate ? et("Get another suggestion") : et("This sentence has the most suggestions allowed"), '',
                !detail.canRegenerate);
        } else {
            button('regenerate', et('Get a suggestion'), detail.canRegenerate ? et("Ask the model for a suggestion for this sentence") : et("This sentence has the most suggestions allowed"),
                '', !detail.canRegenerate);
        }
        button('dismiss', '✕', et("Skip this sentence"), 'cm-ac-btn-quiet');
        return box;
    }

    ignoreEvent() {
        return true;
    }
}

const removedWords = Decoration.mark({ class: 'cm-ac-del', attributes: { title: msg("Removed if you accept") } });

const inlineSentence = (key: string, active: boolean) => Decoration.mark({
    class: active ? 'cm-academic-inline cm-academic-inline-active' : 'cm-academic-inline',
    attributes: { 'data-academic-key': key },
});

/** The full suggestion text of a diff: what is kept plus what is added. */
const suggestionOf = (diff: InlineDiff) => diff.filter(([op]) => op !== 'del').map(([, text]) => text).join(' ');

function decorationsOf(state: EditorState, onAction: (key: string, action: InlineAction) => void): DecorationSet {
    const marks = state.field(academicMarksField);
    const inline = state.field(academicInlineField);
    if (!inline.enabled) return marks.ranges;

    const out: Range<Decoration>[] = [];
    for (const mark of marksOf(marks.ranges)) {
        out.push(inlineSentence(mark.key, mark.key === marks.active).range(mark.from, mark.to));
        const detail = inline.details[mark.key];
        // A sentence edited since the analysis keeps only its highlight: the suggestion no longer fits it.
        if (!detail || state.sliceDoc(mark.from, mark.to) !== detail.original) continue;
        if (detail.diff) {
            const plan = planInline(detail.original, mark.from, detail.diff)
                ?? { removed: [{ from: mark.from, to: mark.to }], added: [{ at: mark.to, text: suggestionOf(detail.diff), after: true }] };
            for (const range of plan.removed) out.push(removedWords.range(range.from, range.to));
            for (const added of plan.added) {
                out.push(Decoration.widget({ widget: new AddedWords(added.text, added.after), side: added.after ? 1 : -1 }).range(added.at));
            }
        }
        out.push(Decoration.widget({ widget: new SentenceActions(mark.key, detail, onAction), side: 2 }).range(mark.to));
    }
    return Decoration.set(out, true);
}

const marksTheme = EditorView.baseTheme({
    '.cm-academic-mark': {
        backgroundColor: 'var(--warn-soft)',
        borderBottom: '2px solid var(--warn-line)',
        borderRadius: '2px',
        cursor: 'pointer',
    },
    '.cm-academic-mark-active': {
        backgroundColor: 'var(--brand-soft)',
        borderBottom: '2px solid var(--brand)',
        outline: '1px solid var(--brand-line)',
    },
    '.cm-academic-inline': {
        borderBottom: '1px dashed var(--warn-line)',
    },
    '.cm-academic-inline-active': {
        backgroundColor: 'var(--brand-soft)',
        borderBottom: '1px solid var(--brand)',
    },
    '.cm-ac-del': {
        backgroundColor: 'var(--danger-soft)',
        color: 'var(--danger-ink)',
        textDecoration: 'line-through',
        textDecorationThickness: '1.5px',
        borderRadius: '2px',
    },
    '.cm-ac-ins': {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent-soft-ink)',
        borderBottom: '1.5px solid var(--accent-line)',
        borderRadius: '2px',
        padding: '0 1px',
    },
    '.cm-ac-actions': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
        marginLeft: '6px',
        verticalAlign: 'baseline',
        fontFamily: 'var(--font-sans, system-ui, sans-serif)',
        fontSize: '11px',
        lineHeight: '1',
        userSelect: 'none',
    },
    '.cm-ac-btn': {
        cursor: 'pointer',
        border: '1px solid var(--line-strong)',
        borderRadius: '5px',
        backgroundColor: 'var(--surface)',
        color: 'var(--ink)',
        padding: '2px 6px',
        font: 'inherit',
        fontWeight: '600',
    },
    '.cm-ac-btn:hover:not(:disabled)': { backgroundColor: 'var(--surface-muted)' },
    '.cm-ac-btn:disabled': { cursor: 'default', opacity: '0.45' },
    '.cm-ac-btn-accept': {
        backgroundColor: 'var(--brand)',
        borderColor: 'var(--brand)',
        color: 'var(--brand-ink)',
    },
    '.cm-ac-btn-accept:hover:not(:disabled)': { backgroundColor: 'var(--brand-hover)' },
    '.cm-ac-btn-quiet': { borderColor: 'transparent', backgroundColor: 'transparent', color: 'var(--ink-subtle)' },
    '.cm-ac-position': { color: 'var(--ink-subtle)', fontVariantNumeric: 'tabular-nums' },
    '.cm-ac-warn': { color: 'var(--warn-ink)', cursor: 'help', padding: '0 2px' },
    '.cm-ac-busy': { color: 'var(--ink-subtle)', padding: '0 2px' },
});

/**
 * The extension; `onPick` receives the key of a clicked mark, `onAction` the buttons of the inline view.
 */
export function academicMarks(
    onPick: (key: string) => void,
    onAction: (key: string, action: InlineAction) => void = () => undefined,
): Extension {
    return [
        academicMarksField,
        academicInlineField,
        EditorView.decorations.compute([academicMarksField, academicInlineField, 'doc'], (state) => decorationsOf(state, onAction)),
        marksTheme,
        EditorView.domEventHandlers({
            click(event) {
                const target = (event.target as HTMLElement | null)?.closest?.('[data-academic-key]');
                const key = target?.getAttribute('data-academic-key');
                if (key) onPick(key);
                return false;                       // the click still places the cursor
            },
        }),
    ];
}

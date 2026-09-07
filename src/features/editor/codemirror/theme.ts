import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/**
 * Both the chrome and the syntax colours are expressed as CSS custom
 * properties from `globals.css`, so a single theme instance renders correctly
 * in light and dark without rebuilding the editor.
 */
export const editorTheme = EditorView.theme({
    '&': {
        height: '100%',
        backgroundColor: 'var(--surface)',
        color: 'var(--ink)',
        fontSize: 'var(--cm-font-size, 13px)',
    },
    '.cm-scroller': {
        fontFamily: 'var(--font-geist-mono), ui-monospace, "SF Mono", Consolas, monospace',
        lineHeight: '1.7',
        overflow: 'auto',
    },
    '.cm-content': {
        padding: '16px 0',
        caretColor: 'var(--cm-cursor)',
    },
    '&.cm-focused': {
        outline: 'none',
    },
    '.cm-line': {
        padding: '0 16px',
    },

    // Gutter
    '.cm-gutters': {
        backgroundColor: 'color-mix(in srgb, var(--surface-muted) 50%, transparent)',
        color: 'var(--ink-subtle)',
        border: 'none',
        borderRight: '1px solid var(--line)',
        paddingRight: '2px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 8px 0 12px',
        minWidth: '32px',
    },
    '.cm-activeLineGutter': {
        backgroundColor: 'var(--cm-active-line)',
        color: 'var(--ink-muted)',
    },
    '.cm-foldGutter .cm-gutterElement': {
        padding: '0 2px',
    },

    // Selection & cursor
    '.cm-activeLine': {
        backgroundColor: 'var(--cm-active-line)',
    },
    '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: 'var(--cm-cursor)',
        borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: 'var(--cm-selection)',
    },
    '.cm-selectionMatch': {
        backgroundColor: 'color-mix(in srgb, var(--brand) 14%, transparent)',
    },
    '&.cm-focused .cm-matchingBracket': {
        backgroundColor: 'color-mix(in srgb, var(--brand) 20%, transparent)',
        outline: '1px solid color-mix(in srgb, var(--brand) 45%, transparent)',
        color: 'inherit',
    },
    '&.cm-focused .cm-nonmatchingBracket': {
        backgroundColor: 'color-mix(in srgb, var(--danger) 20%, transparent)',
    },

    // Autocomplete popup
    '.cm-tooltip': {
        backgroundColor: 'var(--surface-raised)',
        border: '1px solid var(--line)',
        borderRadius: '10px',
        overflow: 'hidden',
        boxShadow: '0 4px 12px -2px rgb(0 0 0 / 0.1), 0 16px 40px -12px rgb(0 0 0 / 0.18)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
        fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
        fontSize: '12.5px',
        maxHeight: '16em',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
        padding: '4px 10px',
        color: 'var(--ink-muted)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: 'var(--brand-soft)',
        color: 'var(--brand-soft-ink)',
    },
    '.cm-completionDetail': {
        color: 'var(--ink-subtle)',
        fontStyle: 'normal',
        marginLeft: '8px',
    },
    '.cm-completionIcon': {
        color: 'var(--ink-subtle)',
    },

    // Lint (compile errors)
    '.cm-diagnostic': {
        fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
        fontSize: '12.5px',
        padding: '6px 10px',
        borderLeftWidth: '3px',
    },
    '.cm-diagnostic-error': {
        borderLeftColor: 'var(--danger)',
    },
    '.cm-diagnostic-warning': {
        borderLeftColor: '#f59e0b',
    },
    '.cm-lintRange-error': {
        backgroundImage: 'none',
        textDecoration: 'underline wavy var(--danger)',
        textUnderlineOffset: '3px',
    },
    '.cm-lintRange-warning': {
        backgroundImage: 'none',
        textDecoration: 'underline wavy #f59e0b',
        textUnderlineOffset: '3px',
    },
    '.cm-lint-marker-error': {
        content: 'none',
    },

    // Search panel
    '.cm-panels': {
        backgroundColor: 'var(--surface-muted)',
        color: 'var(--ink)',
        borderTop: '1px solid var(--line)',
    },
    '.cm-panel input, .cm-panel button': {
        fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
    },
    '.cm-searchMatch': {
        backgroundColor: 'color-mix(in srgb, #f59e0b 30%, transparent)',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'color-mix(in srgb, var(--brand) 35%, transparent)',
    },
});

/**
 * stex emits legacy token names (tag/builtin/keyword/atom/bracket/…) which
 * `StreamLanguage` maps onto standard highlight tags. A broad set is styled so
 * the result stays correct regardless of which tag a token lands on.
 */
export const latexHighlightStyle = HighlightStyle.define([
    // \commands
    { tag: tags.tagName, color: 'var(--syn-command)', fontWeight: '500' },
    { tag: tags.keyword, color: 'var(--syn-command)', fontWeight: '500' },
    { tag: tags.controlKeyword, color: 'var(--syn-command)', fontWeight: '500' },

    // environment names, package names
    { tag: tags.standard(tags.variableName), color: 'var(--syn-builtin)' },
    { tag: tags.variableName, color: 'var(--syn-builtin)' },
    { tag: tags.className, color: 'var(--syn-builtin)' },
    { tag: tags.typeName, color: 'var(--syn-builtin)' },
    { tag: tags.special(tags.variableName), color: 'var(--syn-builtin)' },

    // math mode, literals
    { tag: tags.atom, color: 'var(--syn-atom)' },
    { tag: tags.literal, color: 'var(--syn-atom)' },
    { tag: tags.string, color: 'var(--syn-string)' },
    { tag: tags.number, color: 'var(--syn-number)' },

    { tag: tags.bracket, color: 'var(--syn-bracket)' },
    { tag: tags.brace, color: 'var(--syn-bracket)' },
    { tag: tags.squareBracket, color: 'var(--syn-bracket)' },
    { tag: tags.paren, color: 'var(--syn-bracket)' },

    { tag: tags.comment, color: 'var(--syn-comment)', fontStyle: 'italic' },
    { tag: tags.lineComment, color: 'var(--syn-comment)', fontStyle: 'italic' },

    { tag: tags.invalid, color: 'var(--syn-invalid)' },
]);

export const latexHighlighting = syntaxHighlighting(latexHighlightStyle);

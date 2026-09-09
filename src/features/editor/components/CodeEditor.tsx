'use client';

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import {
    EditorView,
    keymap,
    lineNumbers,
    highlightActiveLine,
    highlightActiveLineGutter,
    drawSelection,
    rectangularSelection,
    crosshairCursor,
    highlightSpecialChars,
} from '@codemirror/view';
import { history, historyKeymap, defaultKeymap, indentWithTab } from '@codemirror/commands';
import {
    bracketMatching,
    foldGutter,
    foldKeymap,
    indentOnInput,
    indentUnit,
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap } from '@codemirror/autocomplete';
import { highlightSelectionMatches, searchKeymap, search } from '@codemirror/search';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next';
import { Bold, Code, Heading1, Heading2, ImageIcon, Italic, List, Sigma, Type } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { CodeMirrorCollaborationBinding } from '@/features/collaboration';
import { latexCompletions, latexLanguage } from '../codemirror/latex';
import { editorTheme, latexHighlighting } from '../codemirror/theme';
import { LatexLogEntry } from '../utils/parseLatexLog';

const FONT_SIZES = [12, 13, 14, 16, 18];
const FONT_SIZE_KEY = 'kltn-editor-font-size';

/**
 * Counts lines and words in one pass without allocating.
 *
 * The obvious `split(/\s+/).filter(Boolean).length` builds an array with one
 * entry per word — around 90k entries on a thesis-sized document — which cost
 * ~8ms per keystroke. This does the same job in ~1.5ms with no garbage.
 */
function countDocument(code: string) {
    let lineCount = 1;
    let wordCount = 0;
    let inWord = false;

    for (let index = 0; index < code.length; index += 1) {
        const charCode = code.charCodeAt(index);
        const isNewline = charCode === 10;
        const isSpace = isNewline || charCode === 32 || charCode === 9 || charCode === 13;

        if (isNewline) {
            lineCount += 1;
        }

        if (isSpace) {
            inWord = false;
        } else if (!inWord) {
            inWord = true;
            wordCount += 1;
        }
    }

    return { lineCount, wordCount };
}

interface CodeEditorProps {
    code: string;
    onChange: (val: string) => void;
    onUploadAsset?: (file: File) => Promise<void>;
    isUploadingAsset?: boolean;
    /** Set by the outline / error panel to scroll a 1-based line into view. */
    gotoLine?: { line: number; nonce: number } | null;
    /** Reports the currently highlighted text, for "scan selection". */
    onSelectionChange?: (selected: string) => void;
    /** Compile errors, rendered inline as squiggles plus gutter markers. */
    diagnostics?: LatexLogEntry[];
    /** When present, Y.Text is the document source of truth instead of `code`. */
    collaboration?: CodeMirrorCollaborationBinding | null;
    /** Covers both viewer permissions and the initial synchronization window. */
    readOnly?: boolean;
}

export default function CodeEditor({
    code,
    onChange,
    onUploadAsset,
    isUploadingAsset = false,
    gotoLine = null,
    onSelectionChange,
    diagnostics = [],
    collaboration = null,
    readOnly = false,
}: CodeEditorProps) {
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const editableCompartmentRef = useRef(new Compartment());

    // Kept in refs so the editor is built once and never torn down on re-render.
    const onChangeRef = useRef(onChange);
    const onSelectionChangeRef = useRef(onSelectionChange);
    onChangeRef.current = onChange;
    onSelectionChangeRef.current = onSelectionChange;

    const [fontSize, setFontSize] = useState(13);
    const [isReady, setIsReady] = useState(false);

    // The status counters are cosmetic, so they run against a deferred copy of
    // the document at low priority and never block a keystroke.
    const deferredCode = useDeferredValue(code);
    const { lineCount, wordCount } = useMemo(() => countDocument(deferredCode), [deferredCode]);

    useEffect(() => {
        const stored = Number(window.localStorage.getItem(FONT_SIZE_KEY));
        if (FONT_SIZES.includes(stored)) {
            setFontSize(stored);
        }
    }, []);

    const changeFontSize = (size: number) => {
        setFontSize(size);
        window.localStorage.setItem(FONT_SIZE_KEY, String(size));
    };

    // ---------------------------------------------------------- create view

    useEffect(() => {
        if (!hostRef.current || viewRef.current) {
            return;
        }

        const collaborationExtensions = collaboration
            ? [
                yCollab(collaboration.text, collaboration.awareness, {
                    undoManager: collaboration.undoManager,
                }),
                keymap.of(yUndoManagerKeymap),
            ]
            : [history()];

        const view = new EditorView({
            parent: hostRef.current,
            state: EditorState.create({
                doc: collaboration ? collaboration.text.toString() : code,
                extensions: [
                    lineNumbers(),
                    foldGutter(),
                    lintGutter(),
                    highlightActiveLine(),
                    highlightActiveLineGutter(),
                    highlightSpecialChars(),
                    highlightSelectionMatches(),
                    drawSelection(),
                    rectangularSelection(),
                    crosshairCursor(),
                    ...collaborationExtensions,
                    search(),
                    indentOnInput(),
                    indentUnit.of('  '),
                    bracketMatching(),
                    closeBrackets(),
                    autocompletion({ override: [latexCompletions], icons: false }),
                    latexLanguage,
                    latexHighlighting,
                    editorTheme,
                    EditorView.lineWrapping,
                    editableCompartmentRef.current.of([
                        EditorState.readOnly.of(readOnly),
                        EditorView.editable.of(!readOnly),
                    ]),
                    keymap.of([
                        ...closeBracketsKeymap,
                        ...defaultKeymap,
                        ...(collaboration ? [] : historyKeymap),
                        ...foldKeymap,
                        ...completionKeymap,
                        ...searchKeymap,
                        indentWithTab,
                    ]),
                    EditorView.updateListener.of((update) => {
                        if (update.docChanged && !collaboration) {
                            onChangeRef.current(update.state.doc.toString());
                        }

                        if (update.selectionSet || update.docChanged) {
                            const { from, to } = update.state.selection.main;
                            onSelectionChangeRef.current?.(update.state.sliceDoc(from, to));
                        }
                    }),
                ],
            }),
        });

        viewRef.current = view;
        setIsReady(true);

        return () => {
            view.destroy();
            viewRef.current = null;
            setIsReady(false);
        };
        // The view is rebuilt only when switching between REST and a Yjs room.
        // `code` remains synchronized by the effect below in REST mode.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [collaboration?.awareness, collaboration?.text, collaboration?.undoManager]);

    // ------------------------------------------------- sync incoming `code`

    useEffect(() => {
        const view = viewRef.current;
        if (!view || collaboration) {
            return;
        }

        const current = view.state.doc.toString();
        if (current === code) {
            return;
        }

        // Only fires for external changes (file switch, applied AI suggestion),
        // because local typing already round-trips to the same string.
        view.dispatch({
            changes: { from: 0, to: current.length, insert: code },
        });
    }, [code, collaboration]);

    // ----------------------------------------------- permissions / sync gate

    useEffect(() => {
        const view = viewRef.current;
        if (!view) {
            return;
        }

        view.dispatch({
            effects: editableCompartmentRef.current.reconfigure([
                EditorState.readOnly.of(readOnly),
                EditorView.editable.of(!readOnly),
            ]),
        });
    }, [readOnly]);

    // ------------------------------------------------------------ jump line

    useEffect(() => {
        const view = viewRef.current;
        if (!view || !gotoLine) {
            return;
        }

        const lineNumber = Math.min(Math.max(gotoLine.line, 1), view.state.doc.lines);
        const line = view.state.doc.line(lineNumber);

        view.dispatch({
            selection: { anchor: line.from, head: line.to },
            effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
        });
        // Depends only on `gotoLine`: a fresh request is what moves the cursor.
        view.focus();
    }, [gotoLine]);

    // ---------------------------------------------------------- diagnostics

    useEffect(() => {
        const view = viewRef.current;
        if (!view || !isReady) {
            return;
        }

        const totalLines = view.state.doc.lines;

        const converted: Diagnostic[] = diagnostics
            .filter((entry) => entry.line && entry.line >= 1 && entry.line <= totalLines)
            .map((entry) => {
                const line = view.state.doc.line(entry.line as number);
                return {
                    from: line.from,
                    to: line.to,
                    severity: entry.severity === 'info' ? 'info' : entry.severity,
                    message: entry.detail ? `${entry.message}\n${entry.detail}` : entry.message,
                } satisfies Diagnostic;
            });

        view.dispatch(setDiagnostics(view.state, converted));
        // Deliberately not keyed on `code`: CodeMirror remaps diagnostic ranges
        // through subsequent edits, so re-setting them on every keystroke would
        // snap them back to stale line numbers.
    }, [diagnostics, isReady]);

    // -------------------------------------------------------------- toolbar

    const wrapSelection = useCallback((before: string, after: string) => {
        const view = viewRef.current;
        if (!view || view.state.readOnly) {
            return;
        }

        const { from, to } = view.state.selection.main;
        const selected = view.state.sliceDoc(from, to);

        view.dispatch({
            changes: { from, to, insert: `${before}${selected}${after}` },
            selection: {
                anchor: from + before.length,
                head: from + before.length + selected.length,
            },
            scrollIntoView: true,
        });

        view.focus();
    }, []);

    const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file && onUploadAsset) {
            await onUploadAsset(file);
        }
        event.target.value = '';
    };

    return (
        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
            {/* Toolbar */}
            <div className="flex h-11 shrink-0 select-none items-center gap-0.5 border-b border-line bg-surface px-2">
                <ToolbarButton disabled={readOnly} label="In đậm" onClick={() => wrapSelection('\\textbf{', '}')}>
                    <Bold className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label="In nghiêng" onClick={() => wrapSelection('\\textit{', '}')}>
                    <Italic className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label="Mã lệnh" onClick={() => wrapSelection('\\texttt{', '}')}>
                    <Code className="size-4" aria-hidden />
                </ToolbarButton>

                <Divider />

                <ToolbarButton disabled={readOnly} label="Section" onClick={() => wrapSelection('\\section{', '}')}>
                    <Heading1 className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label="Subsection" onClick={() => wrapSelection('\\subsection{', '}')}>
                    <Heading2 className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton
                    label="Danh sách"
                    disabled={readOnly}
                    onClick={() => wrapSelection('\\begin{itemize}\n  \\item ', '\n\\end{itemize}')}
                >
                    <List className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label="Công thức" onClick={() => wrapSelection('$', '$')}>
                    <Sigma className="size-4" aria-hidden />
                </ToolbarButton>

                {onUploadAsset && (
                    <>
                        <Divider />
                        <ToolbarButton
                            label="Chèn ảnh"
                            disabled={isUploadingAsset || readOnly}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <ImageIcon className="size-4" aria-hidden />
                        </ToolbarButton>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/*,.pdf,.eps"
                            onChange={handleFileSelected}
                        />
                    </>
                )}

                <div className="ml-auto flex items-center gap-2">
                    <label className="flex items-center gap-1 text-ink-subtle" title="Cỡ chữ">
                        <Type className="size-3.5" aria-hidden />
                        <span className="sr-only">Cỡ chữ</span>
                        <select
                            value={fontSize}
                            onChange={(event) => changeFontSize(Number(event.target.value))}
                            className="cursor-pointer rounded border border-line bg-surface py-0.5 pl-1 pr-0.5 text-[11px] text-ink-muted outline-none transition-colors hover:border-line-strong focus:border-brand"
                        >
                            {FONT_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    {size}px
                                </option>
                            ))}
                        </select>
                    </label>

                    <span className="hidden whitespace-nowrap font-mono text-[11px] text-ink-subtle xl:inline">
                        {lineCount} dòng · {wordCount} từ
                    </span>
                </div>
            </div>

            {/* CodeMirror host */}
            <div
                ref={hostRef}
                className="scrollbar-slim min-h-0 flex-1 overflow-hidden"
                style={{ ['--cm-font-size' as string]: `${fontSize}px` }}
            />
        </main>
    );
}

const Divider = () => <span className="mx-1.5 h-4 w-px bg-line" aria-hidden />;

function ToolbarButton({
    label,
    onClick,
    disabled = false,
    children,
}: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className={cn(
                'grid size-8 cursor-pointer place-items-center rounded-md text-ink-muted transition-colors',
                'hover:bg-surface-muted hover:text-ink disabled:pointer-events-none disabled:opacity-40'
            )}
        >
            {children}
        </button>
    );
}

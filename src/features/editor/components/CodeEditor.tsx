'use client';

import React, { useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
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
    dropCursor,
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
import { Bold, Code, Heading1, Heading2, ImageIcon, Italic, List, Loader2, Sigma, Type } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import type { CodeMirrorCollaborationBinding } from '@/features/collaboration';
import { latexCompletions, latexLanguage } from '../codemirror/latex';
import { flashRanges, referenceFlash } from '../codemirror/referenceFlash';
import {
    academicMarks,
    addAcademicMarks,
    findAcademicMark,
    keepAcademicMarks,
    locate,
    setAcademicInline,
    setAcademicMarks,
    setActiveAcademicMark,
    type MarkRange,
} from '../codemirror/academicMarks';
import { setEditorLocale } from '../codemirror/editorLocale';
import { useAcademicMarksStore, type AcademicMark } from '@/stores/useAcademicMarksStore';
import { editorTheme, latexHighlighting } from '../codemirror/theme';
import { referenceEdits, referenceRanges, type ReferenceRename } from '../utils/fileReferences';
import {
    ASSET_ACCEPT,
    clampToDocumentBody,
    figureSnippets,
    graphicxInsertion,
    hasDraggedAsset,
    hasDraggedFiles,
    isLatexGraphicName,
    isUploadableAsset,
    PROJECT_ASSET_TYPE,
} from '../utils/assetFiles';
import { LatexLogEntry } from '../utils/parseLatexLog';
import { suggestLatexFix } from '../utils/latexQuickFix';
import { useT } from '@/lib/i18n';

const CAPTION_OPEN = '\\caption{';

/**
 * Inserts a figure per uploaded image at the drop point, kept inside the
 * document body and on lines of their own, plus
 * `\usepackage{graphicx}` when the document needs it, as one undo step. The
 * cursor lands in the last caption, ready to type.
 */
function insertFigures(view: EditorView, dropAt: number, paths: string[]) {
    const { doc } = view.state;
    const source = doc.toString();
    const at = clampToDocumentBody(source, dropAt);
    const line = doc.lineAt(at);
    const text = `${at > line.from ? '\n' : ''}${figureSnippets(paths, source)}${at < line.to ? '\n' : ''}`;

    const graphicx = graphicxInsertion(source);
    const changes = [{ from: at, insert: text }];
    let shift = 0;
    if (graphicx) {
        changes.unshift({ from: graphicx.at, insert: graphicx.text });
        if (graphicx.at <= at) {
            shift = graphicx.text.length;
        }
    }
    changes.sort((first, second) => first.from - second.from);

    view.dispatch({
        changes,
        selection: { anchor: at + shift + text.lastIndexOf(CAPTION_OPEN) + CAPTION_OPEN.length },
        scrollIntoView: true,
        userEvent: 'input.drop',
    });
    view.focus();
}

const FONT_SIZES = [12, 13, 14, 16, 18];
const FONT_SIZE_OPTIONS = FONT_SIZES.map((size) => ({ value: String(size), label: `${size}px` }));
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

/** A renamed file or folder to highlight the references of. */
export interface ReferenceTarget {
    path: string;
    target: ReferenceRename['target'];
    /** `\graphicspath` folders of the project, for image paths written relative to them. */
    dirs: string[];
}

/** What the page can ask of the open document. */
export interface CodeEditorHandle {
    /**
     * Points references at a renamed file or folder, as one undo step, and
     * highlights them. Returns how many references changed.
     */
    renameReferences(rename: ReferenceRename, dirs: string[]): number;
    /** Highlights references, e.g. ones updated while the file was closed. */
    flashReferences(targets: ReferenceTarget[]): number;
    /** Applies the suggested fix for a compile error as one undo step; false when it no longer fits. */
    fixError(entry: LatexLogEntry): boolean;
}

interface CodeEditorProps {
    handleRef?: React.Ref<CodeEditorHandle>;
    code: string;
    onChange: (val: string) => void;
    onUploadAsset?: (file: File) => Promise<void>;
    /**
     * Uploads images dropped onto the text and resolves to the paths to insert,
     * leaving out files that failed. The editor inserts them where they were dropped.
     */
    onDropImages?: (files: File[]) => Promise<string[]>;
    /** Explains a drop that inserts nothing, e.g. an image pdfLaTeX cannot place. */
    onDropProblem?: (message: string) => void;
    isUploadingAsset?: boolean;
    /** Set by the outline / error panel to scroll a 1-based line into view. */
    gotoLine?: { line: number; nonce: number } | null;
    /** Reports the currently highlighted text, for "scan selection". */
    onSelectionChange?: (selected: string) => void;
    /** Compile errors, rendered inline as squiggles plus gutter markers. */
    diagnostics?: LatexLogEntry[];
    /** The file shown, to tell its academic marks from those of another file. */
    nodeId?: string | null;
    /** False while the file's text is still loading, when nothing can be placed in it yet. */
    isTextShown?: boolean;
    /** When present, Y.Text is the document source of truth instead of `code`. */
    collaboration?: CodeMirrorCollaborationBinding | null;
    /** Covers both viewer permissions and the initial synchronization window. */
    readOnly?: boolean;
}

export default function CodeEditor({
    code,
    onChange,
    onUploadAsset,
    onDropImages,
    onDropProblem,
    isUploadingAsset = false,
    gotoLine = null,
    onSelectionChange,
    diagnostics = [],
    nodeId = null,
    isTextShown = true,
    collaboration = null,
    readOnly = false,
    handleRef,
}: CodeEditorProps) {
    const { t, locale } = useT();
    // Completions and inline suggestions are built by CodeMirror, outside React.
    setEditorLocale(locale);
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const editableCompartmentRef = useRef(new Compartment());

    // Kept in refs so the editor is built once and never torn down on re-render.
    const onChangeRef = useRef(onChange);
    const onSelectionChangeRef = useRef(onSelectionChange);
    const onDropImagesRef = useRef(onDropImages);
    const onDropProblemRef = useRef(onDropProblem);
    onChangeRef.current = onChange;
    onSelectionChangeRef.current = onSelectionChange;
    onDropImagesRef.current = onDropImages;
    onDropProblemRef.current = onDropProblem;

    /**
     * Drop positions waiting for their upload, kept in step with edits made
     * meanwhile (by the user or a collaborator) so the figure lands where it was dropped.
     */
    const pendingDropsRef = useRef(new Map<number, number>());
    const nextDropIdRef = useRef(0);

    const handledJumpRef = useRef<number | null>(null);

    const [fontSize, setFontSize] = useState(13);
    /** The live view. Rebuilding it (realtime room, language) must rerun the effects that draw on it. */
    const [readyView, setReadyView] = useState<EditorView | null>(null);
    const [isFileDragOver, setIsFileDragOver] = useState(false);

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

    useImperativeHandle(handleRef, () => ({
        renameReferences(rename, dirs) {
            const view = viewRef.current;
            if (!view) {
                return 0;
            }

            const edits = referenceEdits(view.state.doc.toString(), rename, dirs);
            if (edits.length === 0) {
                return 0;
            }

            const transaction = view.state.update({ changes: edits, userEvent: 'input.rename' });
            view.dispatch(transaction);
            flashRanges(view, edits.map(({ from, to }) => ({
                from: transaction.changes.mapPos(from, -1),
                to: transaction.changes.mapPos(to, 1),
            })));
            return edits.length;
        },
        flashReferences(targets) {
            const view = viewRef.current;
            if (!view) {
                return 0;
            }

            const source = view.state.doc.toString();
            const ranges = targets
                .flatMap(({ path, target, dirs }) => referenceRanges(source, path, target, dirs))
                .sort((first, second) => first.from - second.from);
            flashRanges(view, ranges);
            return ranges.length;
        },
        fixError(entry) {
            const view = viewRef.current;
            const fix = view && !view.state.readOnly && suggestLatexFix(view.state.doc.toString(), entry);
            if (!view || !fix) {
                return false;
            }

            const transaction = view.state.update({ changes: fix.edits, userEvent: 'input.fix' });
            const ranges = fix.edits.map(({ from, to }) => ({
                from: transaction.changes.mapPos(from, -1),
                to: transaction.changes.mapPos(to, 1),
            }));
            view.dispatch(transaction);
            view.dispatch({
                selection: { anchor: ranges[0].to },
                effects: EditorView.scrollIntoView(ranges[0].from, { y: 'center' }),
            });
            flashRanges(view, ranges.filter(({ from, to }) => from < to));
            view.focus();
            return true;
        },
    }), []);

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
                    dropCursor(),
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
                    referenceFlash,
                    academicMarks(
                        (key) => useAcademicMarksStore.getState().pickMark(key),
                        (key, action) => useAcademicMarksStore.getState().requestAction(key, action),
                    ),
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
                        if (update.docChanged && pendingDropsRef.current.size > 0) {
                            pendingDropsRef.current.forEach((position, dropId) => {
                                pendingDropsRef.current.set(dropId, update.changes.mapPos(position));
                            });
                        }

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
        setReadyView(view);

        // Image drops are caught on the whole editor in the capture phase.
        // CodeMirror's own handlers only cover the text itself, so a drop on the
        // gutter or below the last line would be lost; and on the text, its default
        // drop would paste the image's bytes, or a tree row's path, as text.
        const handleDragOver = (event: DragEvent) => {
            const fromComputer = hasDraggedFiles(event.dataTransfer) && Boolean(onDropImagesRef.current);
            if (!fromComputer && !hasDraggedAsset(event.dataTransfer)) {
                return;
            }
            event.preventDefault();
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = view.state.readOnly ? 'none' : 'copy';
            }
            setIsFileDragOver(true);
        };

        const handleDragLeave = (event: DragEvent) => {
            if (!view.dom.contains(event.relatedTarget as Node | null)) {
                setIsFileDragOver(false);
            }
        };

        const handleDrop = (event: DragEvent) => {
            setIsFileDragOver(false);

            // An image already in the project, dragged from the file tree: no upload.
            if (hasDraggedAsset(event.dataTransfer)) {
                event.preventDefault();
                event.stopPropagation();
                const path = event.dataTransfer?.getData(PROJECT_ASSET_TYPE) ?? '';
                if (!path || view.state.readOnly) {
                    return;
                }
                if (!isLatexGraphicName(path)) {
                    onDropProblemRef.current?.(
                        t("pdfLaTeX cannot include “{value}”: only PNG, JPG, PDF or EPS are supported.", { value: path.slice(path.lastIndexOf('/') + 1) })
                    );
                    return;
                }
                insertFigures(view, view.posAtCoords({ x: event.clientX, y: event.clientY }, false), [path]);
                return;
            }

            const upload = onDropImagesRef.current;
            const images = Array.from(event.dataTransfer?.files ?? []).filter(isUploadableAsset);
            if (!hasDraggedFiles(event.dataTransfer) || !upload || images.length === 0) {
                return; // text drags, and text files, keep CodeMirror's behaviour
            }

            event.preventDefault();
            event.stopPropagation();
            if (view.state.readOnly) {
                return;
            }

            // Not precise: a drop beside or below the text takes the nearest position.
            const at = view.posAtCoords({ x: event.clientX, y: event.clientY }, false);
            const dropId = nextDropIdRef.current++;
            pendingDropsRef.current.set(dropId, at);

            void upload(images)
                .then((paths) => {
                    const position = pendingDropsRef.current.get(dropId);
                    if (paths.length > 0 && position !== undefined && viewRef.current === view) {
                        insertFigures(view, position, paths);
                    }
                })
                .finally(() => pendingDropsRef.current.delete(dropId));
        };

        view.dom.addEventListener('dragover', handleDragOver, true);
        view.dom.addEventListener('dragleave', handleDragLeave, true);
        view.dom.addEventListener('drop', handleDrop, true);

        return () => {
            view.dom.removeEventListener('dragover', handleDragOver, true);
            view.dom.removeEventListener('dragleave', handleDragLeave, true);
            view.dom.removeEventListener('drop', handleDrop, true);
            view.destroy();
            viewRef.current = null;
            setReadyView(null);
        };
        // The view is rebuilt only when switching between REST and a Yjs room.
        // `code` remains synchronized by the effect below in REST mode.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [collaboration?.awareness, collaboration?.text, collaboration?.undoManager, t]);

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
        // The request is withheld while a document loads, so it can arrive twice.
        if (!view || !gotoLine || handledJumpRef.current === gotoLine.nonce) {
            return;
        }
        handledJumpRef.current = gotoLine.nonce;

        const lineNumber = Math.min(Math.max(gotoLine.line, 1), view.state.doc.lines);
        const line = view.state.doc.line(lineNumber);

        view.dispatch({
            selection: { anchor: line.from, head: line.to },
            effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
        });
        // Depends only on `gotoLine`: a fresh request is what moves the cursor.
        view.focus();
    }, [gotoLine]);

    // ------------------------------------------------- academic reviewer marks

    useEffect(() => {
        const view = readyView;
        if (!view || !isTextShown) {
            return;
        }

        /** The marks of the analysed source, placed where their sentences are now. */
        const placed = (marks: AcademicMark[], keys: string[]): MarkRange[] => {
            const doc = view.state.doc.toString();
            const open = new Set(keys);
            return marks.flatMap((mark) => {
                if (!open.has(mark.key)) return [];
                const at = locate(doc, mark.from, mark.text);
                return at === null ? [] : [{ key: mark.key, from: at, to: at + mark.text.length }];
            });
        };

        type MarksState = ReturnType<typeof useAcademicMarksStore.getState>;
        // The inline view draws its suggestions on the marks, so it shows them even with the highlight turned off.
        const shown = (state: MarksState) => state.visible || state.mode === 'inline';

        const apply = (state: MarksState, previous?: MarksState) => {
            if (state.nodeId !== nodeId) {
                return; // Another file's sentences; its editor shows them once it is open.
            }
            const effects = [];
            const fresh = !previous || previous.runId !== state.runId || shown(previous) !== shown(state);
            if (fresh) {
                effects.push(setAcademicMarks.of(shown(state) ? placed(state.marks, state.openKeys) : []));
            } else if (shown(state) && (previous.marks !== state.marks || previous.openKeys !== state.openKeys)) {
                // Drop the accepted or dismissed sentences; add new results and sentences reopened by an undo.
                effects.push(keepAcademicMarks.of(state.openKeys));
                effects.push(addAcademicMarks.of(placed(state.marks, state.openKeys)));
            }
            if (fresh || previous.activeKey !== state.activeKey) {
                effects.push(setActiveAcademicMark.of(state.activeKey));
            }
            if (!previous || previous.mode !== state.mode || previous.details !== state.details) {
                effects.push(setAcademicInline.of({ enabled: state.mode === 'inline', details: state.details }));
            }
            if (effects.length) {
                view.dispatch({ effects });
            }

            if (state.reveal && state.reveal !== previous?.reveal) {
                state.consumeReveal();
                const mark = state.marks.find((item) => item.key === state.reveal?.key);
                const found = findAcademicMark(view.state, state.reveal.key);
                const at = found ?? (mark ? (() => {
                    const from = locate(view.state.doc.toString(), mark.from, mark.text);
                    return from === null ? null : { from, to: from + mark.text.length };
                })() : null);
                if (at) {
                    view.dispatch({
                        selection: { anchor: at.from, head: at.to },
                        effects: EditorView.scrollIntoView(at.from, { y: 'center' }),
                    });
                    flashRanges(view, [{ from: at.from, to: at.to }]);
                } else if (mark) {
                    const line = view.state.doc.line(Math.min(Math.max(mark.line, 1), view.state.doc.lines));
                    view.dispatch({ selection: { anchor: line.from }, effects: EditorView.scrollIntoView(line.from, { y: 'center' }) });
                }
                view.focus();
            }
        };

        apply(useAcademicMarksStore.getState());
        return useAcademicMarksStore.subscribe((state, previous) => apply(state, previous));
    }, [readyView, isTextShown, nodeId]);

    // ---------------------------------------------------------- diagnostics

    useEffect(() => {
        const view = readyView;
        if (!view) {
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
                    message: entry.hint ? `${t(entry.message)}\n${t(entry.hint)}` : t(entry.message),
                } satisfies Diagnostic;
            });

        view.dispatch(setDiagnostics(view.state, converted));
        // Deliberately not keyed on `code`: CodeMirror remaps diagnostic ranges
        // through subsequent edits, so re-setting them on every keystroke would
        // snap them back to stale line numbers.
    }, [diagnostics, readyView, t]);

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
                <ToolbarButton disabled={readOnly} label={t("Bold")} onClick={() => wrapSelection('\\textbf{', '}')}>
                    <Bold className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label={t("Italic")} onClick={() => wrapSelection('\\textit{', '}')}>
                    <Italic className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label={t("Code")} onClick={() => wrapSelection('\\texttt{', '}')}>
                    <Code className="size-4" aria-hidden />
                </ToolbarButton>

                <Divider />

                <ToolbarButton disabled={readOnly} label={t("Section")} onClick={() => wrapSelection('\\section{', '}')}>
                    <Heading1 className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label={t("Subsection")} onClick={() => wrapSelection('\\subsection{', '}')}>
                    <Heading2 className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton
                    label={t("List")}
                    disabled={readOnly}
                    onClick={() => wrapSelection('\\begin{itemize}\n  \\item ', '\n\\end{itemize}')}
                >
                    <List className="size-4" aria-hidden />
                </ToolbarButton>
                <ToolbarButton disabled={readOnly} label={t("Math")} onClick={() => wrapSelection('$', '$')}>
                    <Sigma className="size-4" aria-hidden />
                </ToolbarButton>

                {onUploadAsset && (
                    <>
                        <Divider />
                        <ToolbarButton
                            label={t("Insert image")}
                            disabled={isUploadingAsset || readOnly}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <ImageIcon className="size-4" aria-hidden />
                        </ToolbarButton>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept={ASSET_ACCEPT}
                            onChange={handleFileSelected}
                        />
                    </>
                )}

                <div className="ml-auto flex items-center gap-2">
                    {isUploadingAsset && (
                        <span role="status" className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />{t("Uploading image…")}</span>
                    )}
                    <div className="flex items-center gap-1 text-ink-subtle" title={t("Font size")}>
                        <Type className="size-3.5" aria-hidden />
                        <Select
                            value={String(fontSize)}
                            onChange={(next) => changeFontSize(Number(next))}
                            options={FONT_SIZE_OPTIONS}
                            label={t("Font size")}
                            size="xs"
                        />
                    </div>

                    <span className="hidden whitespace-nowrap font-mono text-[11px] text-ink-subtle xl:inline">
                        {t("{lines} {lineWord} · {words} {wordWord}", {
                            lines: lineCount,
                            lineWord: lineCount === 1 ? t("line") : t("lines"),
                            words: wordCount,
                            wordWord: wordCount === 1 ? t("word") : t("words"),
                        })}
                    </span>
                </div>
            </div>

            {/* CodeMirror host */}
            <div className="relative flex min-h-0 flex-1 flex-col">
                <div
                    ref={hostRef}
                    className="scrollbar-slim min-h-0 flex-1 overflow-hidden"
                    style={{ ['--cm-font-size' as string]: `${fontSize}px` }}
                />

                {isFileDragOver && !readOnly && (
                    <div className="pointer-events-none absolute inset-2 flex items-end justify-center rounded-lg border-2 border-dashed border-brand bg-brand-soft/20 pb-6">
                        <span className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink shadow-pop">{t("Drop images to insert them at the cursor")}</span>
                    </div>
                )}
            </div>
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

import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROJECT_ASSET_TYPE } from '../utils/assetFiles';
import CodeEditor, { type CodeEditorHandle } from './CodeEditor';

const SOURCE = '\\documentclass{article}\n\\begin{document}\nHello\n\\end{document}';
const AFTER_HELLO = SOURCE.indexOf('Hello') + 'Hello'.length;

const dropEvent = (files: File[]) => {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files } });
    return event;
};

const image = () => new File(['x'], 'chart.png', { type: 'image/png' });

describe('code editor image drop', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        // jsdom lays nothing out, so the drop point is resolved by the stub.
        vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue(AFTER_HELLO);
        // Scrolling the inserted figure into view measures text ranges.
        Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
        Range.prototype.getBoundingClientRect = () => new DOMRect();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    const renderEditor = async (onDropImages: () => Promise<string[]>) => {
        const onChange = vi.fn();
        await act(async () => root.render(createElement(CodeEditor, { code: SOURCE, onChange, onDropImages })));
        const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
        return { onChange, view };
    };

    it('uploads a dropped image and inserts a figure plus graphicx in one change', async () => {
        const onDropImages = vi.fn().mockResolvedValue(['images/chart.png']);
        const { onChange, view } = await renderEditor(onDropImages);
        const png = image();
        const notes = new File(['x'], 'notes.txt', { type: 'text/plain' });

        const event = dropEvent([png, notes]);
        await act(async () => {
            container.querySelector('.cm-content')!.dispatchEvent(event);
        });

        expect(event.defaultPrevented).toBe(true);
        expect(onDropImages).toHaveBeenCalledWith([png]);
        expect(onChange).toHaveBeenCalledOnce();
        const result: string = onChange.mock.calls[0][0];
        expect(result.startsWith('\\documentclass{article}\n\\usepackage{graphicx}\n')).toBe(true);
        // The figure sits on its own lines where it was dropped.
        expect(result).toContain('Hello\n\\begin{figure}[htbp]\n');
        expect(result).toContain('\\includegraphics[width=0.8\\linewidth]{images/chart.png}');
        expect(result).toContain('\\end{figure}\n\\end{document}');
        // Typing goes straight into the caption.
        const caret = view.state.selection.main.head;
        expect(view.state.sliceDoc(caret - '\\caption{'.length, caret + 1)).toBe('\\caption{}');
    });

    it('accepts a drop beside the text, on the line numbers', async () => {
        const onDropImages = vi.fn().mockResolvedValue(['images/chart.png']);
        const { onChange } = await renderEditor(onDropImages);

        await act(async () => {
            container.querySelector('.cm-gutters')!.dispatchEvent(dropEvent([image()]));
        });

        expect(onDropImages).toHaveBeenCalledOnce();
        expect(onChange).toHaveBeenCalledWith(expect.stringContaining('{images/chart.png}'));
    });

    it('inserts an image dragged from the file tree without uploading it again', async () => {
        const onDropImages = vi.fn();
        const onDropProblem = vi.fn();
        const onChange = vi.fn();
        await act(async () => root.render(createElement(CodeEditor, { code: SOURCE, onChange, onDropImages, onDropProblem })));
        const treeDrag = (path: string) => {
            const event = new Event('drop', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'dataTransfer', {
                value: {
                    types: [PROJECT_ASSET_TYPE, 'text/plain'],
                    files: [],
                    getData: (type: string) => (type === PROJECT_ASSET_TYPE || type === 'text/plain' ? path : ''),
                },
            });
            return event;
        };

        await act(async () => {
            container.querySelector('.cm-content')!.dispatchEvent(treeDrag('images/logo.png'));
        });
        expect(onDropImages).not.toHaveBeenCalled();
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0][0]).toContain('\\includegraphics[width=0.8\\linewidth]{images/logo.png}');
        // The path is not also pasted as plain text.
        expect(onChange.mock.calls[0][0].match(/images\/logo\.png/g)).toHaveLength(1);

        await act(async () => {
            container.querySelector('.cm-content')!.dispatchEvent(treeDrag('images/anim.gif'));
        });
        expect(onChange).toHaveBeenCalledOnce();
        expect(onDropProblem).toHaveBeenCalledWith(expect.stringContaining('“anim.gif”'));
    });

    it('renames image references as one undo step and highlights them', async () => {
        const source = '\\begin{document}\n\\includegraphics{images/chart.png}\nx\n\\includegraphics[scale=2]{images/chart}\n\\end{document}';
        const onChange = vi.fn();
        const handle = createRef<CodeEditorHandle>();
        await act(async () => root.render(createElement(CodeEditor, { code: source, onChange, handleRef: handle })));

        let count = 0;
        await act(async () => {
            count = handle.current!.renameReferences(
                { oldPath: 'images/chart.png', newPath: 'images/Kết quả.png', target: 'graphics' },
                []
            );
        });

        expect(count).toBe(2);
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0][0]).toBe(
            '\\begin{document}\n\\includegraphics{images/Kết quả.png}\nx\n\\includegraphics[scale=2]{images/Kết quả}\n\\end{document}'
        );
        const flashed = Array.from(container.querySelectorAll('.cm-reference-flash'), (element) => element.textContent);
        expect(flashed).toEqual(['images/Kết quả.png', 'images/Kết quả']);

        const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
        await act(async () => {
            undo(view);
        });
        expect(view.state.doc.toString()).toBe(source);
    });

    it('inserts nothing when the uploads fail, and leaves non-image drops to CodeMirror', async () => {
        const onDropImages = vi.fn().mockResolvedValue([]);
        const { onChange } = await renderEditor(onDropImages);
        const content = container.querySelector('.cm-content')!;

        await act(async () => {
            content.dispatchEvent(dropEvent([image()]));
        });
        expect(onDropImages).toHaveBeenCalledOnce();
        expect(onChange).not.toHaveBeenCalled();

        // A text file is not an upload: CodeMirror pastes its contents as before.
        await act(async () => {
            content.dispatchEvent(dropEvent([new File(['% notes'], 'notes.txt', { type: 'text/plain' })]));
        });
        expect(onDropImages).toHaveBeenCalledOnce();
        await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.stringContaining('% notes')));
    });
});

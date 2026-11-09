import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE_UNDO_MS, useFileActionUndo } from './useFileActionUndo';

type Undo = ReturnType<typeof useFileActionUndo>;

describe('file action undo', () => {
    let container: HTMLDivElement;
    let root: Root;
    let undo: Undo;

    function Harness() {
        const value = useFileActionUndo();
        useEffect(() => { undo = value; });
        return null;
    }

    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.useFakeTimers();
        container = document.createElement('div');
        root = createRoot(container);
        await act(async () => root.render(createElement(Harness)));
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('hides a deleted node at once and deletes it only when the undo window ends', async () => {
        const commit = vi.fn().mockResolvedValue(undefined);
        await act(async () => undo.deleteLater('a', { undone: 'restored a', commit }));

        expect(undo.hiddenIds.has('a')).toBe(true);
        expect(commit).not.toHaveBeenCalled();

        await act(async () => vi.advanceTimersByTime(DELETE_UNDO_MS));

        expect(commit).toHaveBeenCalledOnce();
        expect(undo.hiddenIds.has('a')).toBe(false);
        // Once sent, the delete is no longer undoable.
        expect(undo.canUndo()).toBe(false);
    });

    it('undoes a delete inside the window without contacting the server', async () => {
        const commit = vi.fn().mockResolvedValue(undefined);
        const onRestore = vi.fn();
        await act(async () => undo.deleteLater('a', { undone: 'restored a', commit, onRestore }));

        let message: string | null = null;
        await act(async () => {
            message = await undo.undoLast();
        });
        await act(async () => vi.advanceTimersByTime(DELETE_UNDO_MS * 2));

        expect(message).toBe('restored a');
        expect(undo.hiddenIds.has('a')).toBe(false);
        expect(onRestore).toHaveBeenCalledOnce();
        expect(commit).not.toHaveBeenCalled();
    });

    it('shows the node again when the delete fails on the server', async () => {
        const commit = vi.fn().mockRejectedValue(new Error('500'));
        await act(async () => undo.deleteLater('a', { undone: 'restored a', commit }));

        await act(async () => undo.flush());

        expect(commit).toHaveBeenCalledOnce();
        expect(undo.hiddenIds.has('a')).toBe(false);
    });

    it('undoes the latest action first and reports when nothing is left', async () => {
        const order: string[] = [];
        await act(async () => {
            undo.record('first undone', async () => void order.push('first'));
            undo.record('second undone', async () => void order.push('second'));
        });

        await act(async () => {
            expect(await undo.undoLast()).toBe('second undone');
            expect(await undo.undoLast()).toBe('first undone');
            expect(await undo.undoLast()).toBeNull();
        });

        expect(order).toEqual(['second', 'first']);
    });

    it('sends pending deletes when the editor closes', async () => {
        const commit = vi.fn().mockResolvedValue(undefined);
        await act(async () => undo.deleteLater('a', { undone: 'restored a', commit }));

        await act(async () => root.unmount());
        root = createRoot(container);

        expect(commit).toHaveBeenCalledOnce();
    });
});

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** How long a deleted node stays recoverable before the delete reaches the server. */
export const DELETE_UNDO_MS = 8000;

const MAX_ENTRIES = 20;

interface UndoEntry {
    /** Shown once the action is undone, e.g. "Restored the file “a.tex”". */
    undone: string;
    undo: () => Promise<void> | void;
    /** Set for a delete still waiting to be sent; it leaves the stack once sent. */
    pendingDeleteId?: string;
}

interface PendingDelete {
    timer: ReturnType<typeof setTimeout>;
    commit: () => Promise<void>;
}

/**
 * Undo for file-tree actions, which Ctrl+Z in the text editor does not cover.
 *
 * A delete is held back: the node is hidden at once and only deleted on the
 * server after DELETE_UNDO_MS, so undoing it just shows it again. Re-creating a
 * deleted node instead would give it a new id and lose an asset's stored bytes.
 * A rename is undone by renaming back.
 */
export function useFileActionUndo() {
    const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(() => new Set());
    const stackRef = useRef<UndoEntry[]>([]);
    const pendingRef = useRef(new Map<string, PendingDelete>());

    const setHidden = useCallback((nodeId: string, hidden: boolean) => {
        setHiddenIds((current) => {
            if (current.has(nodeId) === hidden) {
                return current;
            }
            const next = new Set(current);
            if (hidden) {
                next.add(nodeId);
            } else {
                next.delete(nodeId);
            }
            return next;
        });
    }, []);

    const push = useCallback((entry: UndoEntry) => {
        stackRef.current = [...stackRef.current, entry].slice(-MAX_ENTRIES);
    }, []);

    const commitPending = useCallback(async (nodeId: string) => {
        const pending = pendingRef.current.get(nodeId);
        if (!pending) {
            return;
        }

        clearTimeout(pending.timer);
        pendingRef.current.delete(nodeId);
        stackRef.current = stackRef.current.filter((entry) => entry.pendingDeleteId !== nodeId);

        try {
            await pending.commit();
        } catch {
            // `commit` reports its own failure; the node is shown again below.
        } finally {
            setHidden(nodeId, false);
        }
    }, [setHidden]);

    /** Hides the node now and deletes it on the server once it can no longer be undone. */
    const deleteLater = useCallback((nodeId: string, options: {
        undone: string;
        commit: () => Promise<void>;
        onRestore?: () => void;
    }) => {
        if (pendingRef.current.has(nodeId)) {
            return;
        }

        setHidden(nodeId, true);
        pendingRef.current.set(nodeId, {
            timer: setTimeout(() => void commitPending(nodeId), DELETE_UNDO_MS),
            commit: options.commit,
        });
        push({
            undone: options.undone,
            pendingDeleteId: nodeId,
            undo: () => {
                const pending = pendingRef.current.get(nodeId);
                if (!pending) {
                    return;
                }
                clearTimeout(pending.timer);
                pendingRef.current.delete(nodeId);
                setHidden(nodeId, false);
                options.onRestore?.();
            },
        });
    }, [commitPending, push, setHidden]);

    /** Records an action that already happened, with how to reverse it. */
    const record = useCallback((undone: string, undo: () => Promise<void>) => {
        push({ undone, undo });
    }, [push]);

    /** Reverses the latest action. Resolves to its "undone" message, or null when there is none. */
    const undoLast = useCallback(async () => {
        const entry = stackRef.current.at(-1);
        if (!entry) {
            return null;
        }
        stackRef.current = stackRef.current.slice(0, -1);
        await entry.undo();
        return entry.undone;
    }, []);

    const canUndo = useCallback(() => stackRef.current.length > 0, []);

    /** Sends every held-back delete now, e.g. before a compile reads the project. */
    const flush = useCallback(async () => {
        await Promise.all(Array.from(pendingRef.current.keys(), (nodeId) => commitPending(nodeId)));
    }, [commitPending]);

    const hasPending = hiddenIds.size > 0;

    useEffect(() => {
        if (!hasPending) {
            return;
        }

        // Closing the tab inside the undo window would otherwise drop the delete.
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        const sendNow = () => void flush();

        window.addEventListener('beforeunload', warn);
        window.addEventListener('pagehide', sendNow);
        return () => {
            window.removeEventListener('beforeunload', warn);
            window.removeEventListener('pagehide', sendNow);
        };
    }, [flush, hasPending]);

    // Leaving the editor in the app sends the deletes rather than dropping them.
    useEffect(() => () => void flush(), [flush]);

    return { hiddenIds, deleteLater, record, undoLast, canUndo, flush };
}

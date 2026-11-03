import { useEffect, useRef, useState } from 'react';
import type { ProjectNode } from '../types/editor.type';

/** Observe content changes across opened files without treating navigation as an edit. */
export function useProjectSourceSnapshot(
    projectId: string, nodes: ProjectNode[], mainNodeId: string | null,
    loadedNodeId: string | null, content: string,
) {
    const observed = useRef({ projectId, files: new Map<string, string>() });
    const [version, setVersion] = useState(0);

    // The version describes observed editor/remote changes, not a server revision.
    /* eslint-disable react-hooks/set-state-in-effect */
    useEffect(() => {
        if (observed.current.projectId !== projectId) {
            observed.current = { projectId, files: new Map() };
        }
        if (!loadedNodeId) return;
        const files = observed.current.files;
        if (files.has(loadedNodeId) && files.get(loadedNodeId) !== content) {
            setVersion((value) => value + 1);
        }
        files.set(loadedNodeId, content);
    }, [projectId, loadedNodeId, content]);
    /* eslint-enable react-hooks/set-state-in-effect */

    return JSON.stringify([projectId, version, mainNodeId,
        nodes.map(({ id, name, type, parentId, path }) => [id, name, type, parentId, path])]);
}

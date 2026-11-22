import { useCallback, useEffect, useState } from 'react';
import { editorService } from '../services/editor.service';
import { ProjectNode, FileContentResponse } from '../types/editor.type';
import type { ProjectRole } from '@/features/sharing';
import { useT } from '@/lib/i18n';

export function useProject(projectId: string) {
    const { t } = useT();
    const [projectName, setProjectName] = useState('');
    const [fileTree, setFileTree] = useState<ProjectNode[]>([]);
    const [mainFile, setMainFile] = useState<FileContentResponse | null>(null);
    const [mainNodeId, setMainNodeId] = useState<string | null>(null);
    const [currentUserRole, setCurrentUserRole] = useState<ProjectRole>('owner');
    /**
     * Loading covers only the first load of a project. A refresh after an upload,
     * rename or delete updates the data in place: showing the loading screen again
     * would unmount the text editor, dropping its undo history and cursor, and any
     * edit in flight such as a figure about to be inserted for a dropped image.
     */
    const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
    const loading = loadedProjectId !== projectId;
    const [error, setError] = useState<string | null>(null);

    const loadProject = useCallback(async () => {
        if (!projectId) {
            return;
        }

        try {
            setError(null);

            // 🔥 Load project + tree song song
            const [project, tree] = await Promise.all([
                editorService.getProject(projectId),
                editorService.getProjectTree(projectId),
            ]);

            setProjectName(project.title);
            setCurrentUserRole(project.currentUserRole ?? 'owner');
            setFileTree(tree.nodes);

            // Prefer the chosen main entry, then main.tex, then the first file.
            const chosenMainNode = project.mainNodeId
                ? tree.nodes.find((n: ProjectNode) => n.id === project.mainNodeId && n.type === 'file')
                : undefined;

            const mainNode =
                chosenMainNode ||
                tree.nodes.find((n: ProjectNode) => n.type === 'file' && n.name === 'main.tex') ||
                tree.nodes.find((n: ProjectNode) => n.type === 'file');

            if (mainNode) {
                setMainNodeId(mainNode.id);
                const file = await editorService.getFileContent(projectId, mainNode.id);
                setMainFile(file);
            } else {
                setMainNodeId(null);
                setMainFile(null);
            }

            // Returned so callers can locate a node they just created.
            return tree.nodes as ProjectNode[];
        } catch (err: unknown) {
            console.error(err);
            setError(t("Failed to load project"));
            return undefined;
        } finally {
            setLoadedProjectId(projectId);
        }
    }, [projectId, t]);

    useEffect(() => {
        loadProject();
    }, [loadProject]);

    return {
        projectName,
        fileTree,
        mainFile,
        mainNodeId,
        currentUserRole,
        loading,
        error,
        refreshProject: loadProject,
    };
}

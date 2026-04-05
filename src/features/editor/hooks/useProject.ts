import { useEffect, useState } from 'react';
import { editorService } from '../services/editor.service';
import { ProjectNode, FileContentResponse } from '../types/editor.type';

export function useProject(projectId: string) {
    const [projectName, setProjectName] = useState('');
    const [fileTree, setFileTree] = useState<ProjectNode[]>([]);
    const [mainFile, setMainFile] = useState<FileContentResponse | null>(null);
    const [mainNodeId, setMainNodeId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!projectId) return;

        async function loadProject() {
            try {
                setLoading(true);
                setError(null);

                // 🔥 Load project + tree song song
                const [project, tree] = await Promise.all([
                    editorService.getProject(projectId),
                    editorService.getProjectTree(projectId),
                ]);

                setProjectName(project.title);
                setFileTree(tree.nodes);

                // 🔥 Tìm main.tex
                const mainNode =
                    tree.nodes.find((n: ProjectNode) => n.type === 'file' && n.name === 'main.tex') ||
                    tree.nodes.find((n: ProjectNode) => n.type === 'file');

                if (mainNode) {
                    setMainNodeId(mainNode.id);
                    const file = await editorService.getFileContent(mainNode.id);
                    setMainFile(file);
                } else {
                    setMainNodeId(null);
                    setMainFile(null);
                }

            } catch (err: unknown) {
                console.error(err);
                setError('Failed to load project');
            } finally {
                setLoading(false);
            }
        }

        loadProject();
    }, [projectId]);

    return {
        projectName,
        fileTree,
        mainFile,
        mainNodeId,
        loading,
        error,
    };
}

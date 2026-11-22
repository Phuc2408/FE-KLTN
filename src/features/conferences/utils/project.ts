import { editorService } from '@/features/editor/services/editor.service';
import type { ProjectNode } from '@/features/editor/types/editor.type';
import { projectService } from '@/features/projects/services/project.service';
import { fillTemplate } from '../templates';
import { msg } from '@/lib/i18n';

/**
 * Creates a project whose main.tex is the conference template. The gateway
 * seeds new projects with its own main.tex, so that file is overwritten — or
 * created when the seed has none.
 */
export async function createProjectFromTemplate(title: string, templateContent: string) {
    const { projectId } = await projectService.create(title.trim() || msg("Untitled Paper"));
    const [project, tree] = await Promise.all([
        editorService.getProject(projectId),
        editorService.getProjectTree(projectId),
    ]);

    const files = tree.nodes.filter((node: ProjectNode) => node.type === 'file');
    let mainNodeId =
        files.find((node: ProjectNode) => node.id === project.mainNodeId)?.id ??
        files.find((node: ProjectNode) => node.name === 'main.tex')?.id;

    if (!mainNodeId) {
        const created = await editorService.createNode(projectId, 'main.tex', 'file');
        mainNodeId = created?.nodeId;
    }

    if (mainNodeId) {
        await editorService.updateFileContent(projectId, mainNodeId, fillTemplate(templateContent, title));
    }

    return projectId;
}

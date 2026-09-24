import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

describe('implemented project API integration in mock transport', () => {
    let projectService: typeof import('@/features/projects/services/project.service').projectService;
    let editorService: typeof import('./editor.service').editorService;
    let mockStore: typeof import('@/lib/mock/store').mockStore;
    const previousMockSetting = process.env.NEXT_PUBLIC_USE_MOCK;

    beforeAll(async () => {
        process.env.NEXT_PUBLIC_USE_MOCK = 'true';
        const NativeUrl = URL;
        vi.stubGlobal('URL', class extends NativeUrl {
            static createObjectURL = vi.fn(() => 'blob:compiled-pdf');
            static revokeObjectURL = vi.fn();
        });
        vi.resetModules();

        ({ projectService } = await import('@/features/projects/services/project.service'));
        ({ editorService } = await import('./editor.service'));
        ({ mockStore } = await import('@/lib/mock/store'));
    });

    beforeEach(() => {
        localStorage.clear();
        mockStore.reset();
    });

    afterAll(() => {
        if (previousMockSetting === undefined) {
            delete process.env.NEXT_PUBLIC_USE_MOCK;
        } else {
            process.env.NEXT_PUBLIC_USE_MOCK = previousMockSetting;
        }
        vi.unstubAllGlobals();
    });

    it('uses canonical project, node, file, and compile routes', async () => {
        const { projectId } = await projectService.create('Contract test');
        await projectService.rename(projectId, 'Renamed project');

        const project = await projectService.getById(projectId);
        expect(project.title).toBe('Renamed project');

        const { nodeId } = await editorService.createNode(projectId, 'chapter.tex', 'file');
        await editorService.updateFileContent(projectId, nodeId, '\\section{Chapter}');
        expect(await editorService.getFileContent(projectId, nodeId)).toMatchObject({
            nodeId,
            content: '\\section{Chapter}',
        });

        await editorService.renameNode(projectId, nodeId, 'chapter-one.tex');
        expect((await editorService.getProjectTree(projectId)).nodes).toEqual(
            expect.arrayContaining([expect.objectContaining({ id: nodeId, name: 'chapter-one.tex' })])
        );

        const queued = await editorService.compileProject(projectId);
        const job = await editorService.getCompileJob(projectId, queued.jobId);
        expect(job.status).toBe('succeeded');
        expect((await editorService.getPdfPreviewResource(job.pdfUrl!)).url).toBe('blob:compiled-pdf');

        await editorService.deleteNode(projectId, nodeId);
        expect((await editorService.getProjectTree(projectId)).nodes).not.toEqual(
            expect.arrayContaining([expect.objectContaining({ id: nodeId })])
        );

        await projectService.delete(projectId);
        await expect(projectService.getById(projectId)).rejects.toMatchObject({
            success: false,
            message: 'Project not found',
        });
    });
});

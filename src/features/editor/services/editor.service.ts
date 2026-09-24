import { clientApi } from '@/lib/api-instance';
import { isMockEnabled } from '@/lib/mock/config';
import { getMockUser } from '@/lib/mock/identity';
import { mockStore } from '@/lib/mock/store';
import {
    CompileJobResponse,
    CompileResponse,
    CreateNodeResponse,
    FileContentResponse,
    PdfPreviewResource,
    ProjectDetailResponse,
    ProjectTreeResponse,
    UploadAssetResponse,
} from '../types/editor.type';


export const editorService = {
    // =========================
    // Project
    // =========================

    getProject: (projectId: string) => {
        return clientApi.get<void, ProjectDetailResponse>(
            `/projects/${projectId}`
        );
    },

    getProjectTree: (projectId: string) => {
        return clientApi.get<void, ProjectTreeResponse>(
            `/projects/${projectId}/tree`
        );
    },

    // =========================
    // Nodes (file / folder)
    // =========================

    createNode: (
        projectId: string,
        name: string,
        type: 'file' | 'folder',
        parentId?: string
    ) => {
        return clientApi.post<
            { name: string; type: string; parentId?: string },
            CreateNodeResponse
        >(`/projects/${projectId}/nodes`, { name, type, parentId });
    },

    renameNode: (projectId: string, nodeId: string, newName: string) => {
        return clientApi.patch<
            { newName: string },
            Record<string, never>
        >(`/projects/${projectId}/nodes/${nodeId}`, { newName });
    },

    deleteNode: (projectId: string, nodeId: string) => {
        return clientApi.delete<void, Record<string, never>>(
            `/projects/${projectId}/nodes/${nodeId}`
        );
    },

    // =========================
    // File
    // =========================

    getFileContent: (projectId: string, nodeId: string) => {
        return clientApi.get<void, FileContentResponse>(
            `/projects/${projectId}/files/${nodeId}`
        );
    },

    updateFileContent: (
        projectId: string,
        nodeId: string,
        content: string,
        baseRevision?: number
    ) => {
        return clientApi.patch<
            { content: string; baseRevision?: number },
            void
        >(`/projects/${projectId}/files/${nodeId}`, { content, baseRevision });
    },

    uploadAsset: (
        projectId: string,
        file: File,
        parentId?: string
    ) => {
        const formData = new FormData();
        if (parentId) {
            formData.append('parentId', parentId);
        }
        formData.append('file', file);

        return clientApi.post<FormData, UploadAssetResponse>(
            `/projects/${projectId}/assets`,
            formData
        );
    },

    getAssetBlobPreviewUrl: async (projectId: string, nodeId: string) => {
        // The real endpoint returns raw bytes. Mock storage already owns a data URL,
        // so keep a small branch instead of manufacturing a Blob response there.
        if (isMockEnabled()) {
            return mockStore.getAsset(nodeId).dataUrl;
        }

        const blob = await clientApi.get<void, Blob>(
            `/projects/${projectId}/assets/${nodeId}`,
            { responseType: 'blob' }
        );
        return URL.createObjectURL(blob);
    },


    // =========================
    // Compile
    // =========================

    compileProject: (projectId: string) => {
        return clientApi.post<
            Record<string, never>,
            CompileResponse
        >(`/projects/${projectId}/compilations`, {});
    },

    getCompileJob: (projectId: string, jobId: string): Promise<CompileJobResponse> => {
        if (isMockEnabled()) {
            const project = mockStore.getProject(projectId, getMockUser());
            const mainNodeId = project?.mainNodeId;
            const file = mainNodeId ? mockStore.getFileContent(mainNodeId) : null;
            const now = new Date().toISOString();

            return Promise.resolve({
                jobId,
                projectId,
                status: file?.lastError ? 'failed' : 'succeeded',
                ...(file?.pdfUrl ? { pdfUrl: file.pdfUrl } : {}),
                ...(file?.lastError ? { log: file.lastError, errorCode: 'LATEX_COMPILE_FAILED' } : {}),
                createdAt: now,
                updatedAt: now,
            });
        }

        return clientApi.get<void, CompileJobResponse>(
            `/projects/${projectId}/compilations/${jobId}`
        );
    },

    getPdfPreviewResource: async (pdfPath: string): Promise<PdfPreviewResource> => {
        if (isMockEnabled() || pdfPath.startsWith('blob:') || pdfPath.startsWith('data:')) {
            return { url: pdfPath, revoke: false };
        }

        const blob = await clientApi.get<void, Blob>(pdfPath, { responseType: 'blob' });
        return { url: URL.createObjectURL(blob), revoke: true };
    },
};

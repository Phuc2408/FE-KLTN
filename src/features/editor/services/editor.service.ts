import { clientApi } from '@/lib/api-instance';
import { isMockEnabled } from '@/lib/mock/config';
import { mockStore } from '@/lib/mock/store';
import {
    CompileResponse,
    CreateNodeResponse,
    FileContentResponse,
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
            { projectId: string; name: string; type: string; parentId?: string },
            CreateNodeResponse
        >('/projects/nodes', { projectId, name, type, parentId });
    },

    renameNode: (nodeId: string, newName: string) => {
        return clientApi.patch<
            { nodeId: string; newName: string },
            Record<string, never>
        >('/projects/rename', { nodeId, newName });
    },

    deleteNode: (nodeId: string) => {
        return clientApi.delete<void, Record<string, never>>(`/projects/${nodeId}`);
    },

    // =========================
    // File
    // =========================

    getFileContent: (nodeId: string) => {
        return clientApi.get<void, FileContentResponse>(
            `/projects/file/${nodeId}`
        );
    },

    updateFileContent: (
        nodeId: string,
        content: string
    ) => {
        return clientApi.patch<
            { content: string },
            void
        >(`/projects/file/${nodeId}`, { content });
    },

    uploadAsset: (
        projectId: string,
        file: File,
        parentId?: string
    ) => {
        const formData = new FormData();
        formData.append('projectId', projectId);
        if (parentId) {
            formData.append('parentId', parentId);
        }
        formData.append('file', file);

        return clientApi.post<FormData, UploadAssetResponse>(
            '/projects/assets',
            formData
        );
    },

    getAssetBlobPreviewUrl: async (nodeId: string) => {
        // This endpoint streams raw bytes, so it bypasses axios — which means it
        // also bypasses the mock adapter and needs its own mock branch.
        if (isMockEnabled()) {
            return mockStore.getAsset(nodeId).dataUrl;
        }

        const baseApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
        const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');

        const response = await fetch(`${baseApiUrl}/projects/assets/${nodeId}`, {
            method: 'GET',
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        if (!response.ok) {
            throw new Error(`Unable to preview asset: ${response.status}`);
        }

        const blob = await response.blob();
        return URL.createObjectURL(blob);
    },


    // =========================
    // Compile
    // =========================

    compileProject: (projectId: string) => {
        return clientApi.post<
            { projectId: string },
            CompileResponse
        >(`/projects/compile`, { projectId });
    },
};

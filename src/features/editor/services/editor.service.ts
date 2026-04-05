import { clientApi } from '@/lib/api-instance';
import { CompileResponse, FileContentResponse, ProjectDetailResponse, ProjectTreeResponse } from '../types/editor.type';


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

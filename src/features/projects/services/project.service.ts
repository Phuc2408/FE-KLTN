import { clientApi } from "@/lib/api-instance";
import {
    ICreateProjectRes,
    IProjectListRes,
    ISingleProjectRes,
    ProjectStatus,
    ProjectView,
} from "../types/project.type";

export const projectService = {
    getAll: (view: ProjectView = "all", search = "") => {
        return clientApi.get<void, IProjectListRes>("/projects", {
            params: { view, ...(search.trim() ? { search: search.trim() } : {}) },
        });
    },

    create: (name: string) => {
        return clientApi.post<{ name: string }, ICreateProjectRes>("/projects", { name });
    },

    getById: (id: string) => {
        return clientApi.get<void, ISingleProjectRes>(`/projects/${id}`);
    },

    rename: (projectId: string, title: string) => {
        return clientApi.patch<{ title: string }, Record<string, never>>(
            `/projects/${projectId}/title`,
            { title }
        );
    },

    clone: (projectId: string) => {
        return clientApi.post<void, ICreateProjectRes>(`/projects/${projectId}/clone`);
    },

    delete: (projectId: string) => {
        return clientApi.delete<void, Record<string, never>>(`/projects/${projectId}`);
    },

    setMainEntry: (projectId: string, nodeId: string) => {
        return clientApi.patch<{ nodeId: string }, Record<string, never>>(
            `/projects/${projectId}/main-entry`,
            { nodeId }
        );
    },

    setStatus: (projectId: string, status: ProjectStatus) => {
        return clientApi.patch<{ status: ProjectStatus }, Record<string, never>>(
            `/projects/${projectId}/status`,
            { status }
        );
    },
};

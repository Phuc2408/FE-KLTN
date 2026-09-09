import { clientApi } from "@/lib/api-instance";
import { ICreateProjectRes, IProjectListRes, ISingleProjectRes, ProjectStatus } from "../types/project.type";

export const projectService = {
    getAll: () => {
        return clientApi.get<void, IProjectListRes>("/projects");
    },

    create: (name: string) => {
        return clientApi.post<{ name: string }, ICreateProjectRes>("/projects", { name });
    },

    getById: (id: string) => {
        return clientApi.get<void, ISingleProjectRes>(`/projects/${id}`);
    },

    /**
     * Deletes a single node (file/folder) and its subtree.
     * Matches the gateway's `DELETE /projects/:nodeId`, which is node-scoped —
     * passing a projectId here does NOT delete a project.
     */
    deleteNode: (nodeId: string) => {
        return clientApi.delete<void, Record<string, never>>(`/projects/${nodeId}`);
    },

    // --- Proposed endpoints: not implemented by the gateway yet --------------
    // These are served by the mock adapter. Guard any UI that calls them with
    // `SUPPORTS_PROPOSED_ENDPOINTS` from `@/lib/capabilities`.

    /** PATCH /projects/:projectId/title */
    rename: (projectId: string, title: string) => {
        return clientApi.patch<{ title: string }, Record<string, never>>(
            `/projects/${projectId}/title`,
            { title }
        );
    },

    /** POST /projects/:projectId/clone */
    clone: (projectId: string) => {
        return clientApi.post<void, ICreateProjectRes>(`/projects/${projectId}/clone`);
    },

    /** DELETE /projects/:projectId/project — removes the project and its whole tree. */
    delete: (projectId: string) => {
        return clientApi.delete<void, Record<string, never>>(`/projects/${projectId}/project`);
    },

    /** PATCH /projects/:projectId/main-entry — chooses the file that `Compile` builds. */
    setMainEntry: (projectId: string, nodeId: string) => {
        return clientApi.patch<{ nodeId: string }, Record<string, never>>(
            `/projects/${projectId}/main-entry`,
            { nodeId }
        );
    },

    /** PATCH /projects/:projectId/status — archive, trash or restore a project. */
    setStatus: (projectId: string, status: ProjectStatus) => {
        return clientApi.patch<{ status: ProjectStatus }, Record<string, never>>(
            `/projects/${projectId}/status`,
            { status }
        );
    },
};

import { clientApi } from "@/lib/api-instance";
import { ICreateProjectRes, IProjectListRes, ISingleProjectRes } from "../types/project.type";

export const projectService = {
    getAll: () => {
        return clientApi.get<void, IProjectListRes>("/projects");
    },

    create: async (name: string) => {
        const res = await clientApi.post<{ name: string }, ICreateProjectRes>(
            "/projects",
            { name }
        );
        console.log("Created project:", res);
        return res;
    },


    delete: (id: string) => {
        return clientApi.delete<void, Record<string, never>>(`/projects/${id}`);
    },

    getById: (id: string) => {
        return clientApi.get<void, ISingleProjectRes>(`/projects/${id}`);
    }
};
export interface IProject {
    id: string;
    title: string;
    pdfUrl?: string;
    lastModified: string;
}

export interface ICreateProjectRes {
    projectId: string;
}

export interface IProjectListRes {
    projects: IProject[];
}

export interface ISingleProjectRes {
    id: string;
    title: string;
    rootNodeId: string;
    createdAt: string;
    updatedAt: string;
}
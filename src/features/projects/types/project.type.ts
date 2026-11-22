import type { ProjectRole } from '@/features/sharing/types/sharing.type';

export type ProjectView = 'all' | 'shared' | 'archived' | 'trashed';
export type ProjectStatus = 'active' | 'archived' | 'trashed';

export interface IProject {
    id: string;
    title: string;
    pdfUrl?: string;
    lastModified: string;
    /** Optional until the gateway ships dashboard collection filters. */
    status?: ProjectStatus;
    access?: 'owner' | 'shared';
    ownerName?: string;
    role?: ProjectRole;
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
    currentUserRole?: ProjectRole;
    /** The latest successful build's PDF; absent before the first one. */
    pdfUrl?: string;
}

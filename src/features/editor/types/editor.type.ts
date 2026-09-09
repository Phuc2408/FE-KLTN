import type { ProjectRole } from '@/features/sharing/types/sharing.type';

export type OutlineItem = {
    id: number;
    type: 'section' | 'subsection' | 'subsubsection';
    title: string;
    lineNumber: number;
};

// ===== Project =====

export interface ProjectDetailResponse {
    id: string;
    title: string;
    rootNodeId: string;
    createdAt: string;
    updatedAt: string;
    /** Chosen compile entry point. Proposed field — empty against the current gateway. */
    mainNodeId?: string;
    currentUserRole?: ProjectRole;
    ownerName?: string;
}

export interface CreateNodeResponse {
    nodeId: string;
}

export interface ProjectNode {
    id: string;
    name: string;
    type: 'file' | 'folder' | 'project' | 'asset';
    parentId: string;
    content?: string;
    path?: string;
    url?: string;
    assetUrl?: string;
}

export interface ProjectTreeResponse {
    nodes: ProjectNode[];
}

// ===== File =====

export interface FileContentResponse {
    nodeId: string;
    fileName: string;
    content: string;
    pdfUrl: string;
    lastError: string;
}

// ===== Compile =====

export interface CompileResponse {
    jobId: string;
    status: 'Queued' | string;
}

export interface UploadAssetResponse {
    nodeId: string;
    name: string;
    path: string;
}

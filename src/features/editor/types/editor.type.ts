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
    /** Chosen compile entry point. */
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
    revision?: number;
}

// ===== Compile =====

export interface CompileResponse {
    jobId: string;
    status: 'Queued';
}

export type CompileJobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface CompileJobResponse {
    jobId: string;
    projectId: string;
    sourceRevision?: number;
    status: CompileJobStatus;
    pdfUrl?: string;
    log?: string;
    errorCode?: string;
    createdAt: string;
    updatedAt: string;
}

export interface PdfPreviewResource {
    url: string;
    revoke: boolean;
}

export interface PdfViewerHandle {
    goToPage: (page: number) => void;
}

export interface UploadAssetResponse {
    nodeId: string;
    name: string;
    path: string;
}

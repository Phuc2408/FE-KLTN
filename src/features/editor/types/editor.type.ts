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
}

export interface ProjectNode {
    id: string;
    name: string;
    type: 'file' | 'folder' | 'project';
    parentId: string;
    content?: string;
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

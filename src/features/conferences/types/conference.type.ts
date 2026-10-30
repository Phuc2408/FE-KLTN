/**
 * Conference review workflow: an advisor opens a conference (e.g. RIVF 2026),
 * student groups attach their LaTeX project as a paper, submit PDF versions,
 * the advisor pins comments on the PDF and finally approves one version that
 * they download and submit themselves.
 */

/** The conference creator is its advisor; everyone they add is a student. */
export type ConferenceRole = 'advisor' | 'student';

/** `completed` = approved and the advisor has downloaded the final PDF. */
export type PaperStatus = 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'completed';

export interface ConferencePerson {
    id: string;
    name: string;
    email: string;
}

export interface Conference {
    id: string;
    name: string;
    description: string;
    website: string;
    /** ISO date (yyyy-mm-dd) of the submission deadline, if known. */
    deadline: string | null;
    /** Hard limit checked before a version can be submitted; null = no limit. */
    maxPages: number | null;
    templateId: string;
    templateName: string;
    /** Full main.tex source new papers start from. */
    templateContent: string;
    /** Secret part of the shared join link. Only returned to the advisor. */
    inviteCode: string | null;
    advisor: ConferencePerson;
    memberEmails: string[];
    createdAt: string;
}

export interface ConferenceSummary extends Conference {
    paperCount: number;
    pendingCount: number;
    approvedCount: number;
    currentUserRole: ConferenceRole;
}

export interface PaperVersion {
    id: string;
    number: number;
    fileName: string;
    size: number;
    pageCount: number | null;
    note: string;
    submittedAt: string;
    submittedBy: ConferencePerson;
}

export interface CommentAttachment {
    id: string;
    name: string;
    mimeType: string;
    size: number;
}

export interface PaperComment {
    id: string;
    versionId: string;
    /** 1-based page number. */
    page: number;
    /** Pin position as a fraction (0–1) of the page width/height. */
    x: number;
    y: number;
    text: string;
    /** Images (screenshots, sketches) shown under the comment. */
    attachments: CommentAttachment[];
    author: ConferencePerson;
    authorRole: ConferenceRole;
    createdAt: string;
    resolved: boolean;
}

export type PaperEventType = 'created' | 'submitted' | 'changes_requested' | 'approved' | 'completed';

export interface PaperEvent {
    id: string;
    type: PaperEventType;
    at: string;
    by: ConferencePerson;
    note: string;
    versionNumber: number | null;
}

export interface Paper {
    id: string;
    conferenceId: string;
    projectId: string;
    title: string;
    groupName: string;
    memberEmails: string[];
    status: PaperStatus;
    versions: PaperVersion[];
    comments: PaperComment[];
    history: PaperEvent[];
    approvedVersionId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ConferenceSettingsInput {
    name: string;
    description: string;
    website: string;
    deadline: string | null;
    maxPages: number | null;
    templateId: string;
    templateName: string;
    templateContent: string;
}

export interface CreateConferenceInput extends ConferenceSettingsInput {
    memberEmails: string[];
}

export interface CreatePaperInput {
    projectId: string;
    title: string;
    groupName: string;
    memberEmails: string[];
}

export interface CreateCommentInput {
    versionId: string;
    page: number;
    x: number;
    y: number;
    text: string;
    images: File[];
}

export const MAX_COMMENT_IMAGES = 4;
export const MAX_COMMENT_IMAGE_BYTES = 5 * 1024 * 1024;

export type ReviewDecision = 'changes_requested' | 'approved';

export interface ConferenceListRes {
    conferences: ConferenceSummary[];
}

export interface ConferenceDetailRes {
    conference: Conference;
    papers: Paper[];
    currentUserRole: ConferenceRole;
}

export interface PaperDetailRes {
    conference: Conference;
    paper: Paper;
    currentUserRole: ConferenceRole;
}

export interface PaperByProjectRes {
    conference: Conference | null;
    paper: Paper | null;
    currentUserRole: ConferenceRole | null;
}

export interface ConferenceInvite {
    conferenceId: string;
    name: string;
    advisorName: string;
    deadline: string | null;
    alreadyMember: boolean;
}

export interface AppNotification {
    id: string;
    title: string;
    body: string;
    href: string;
    createdAt: string;
    read: boolean;
}

export interface NotificationListRes {
    notifications: AppNotification[];
}

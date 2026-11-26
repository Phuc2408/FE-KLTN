/**
 * Conference review workflow: an advisor opens a conference (e.g. RIVF 2026),
 * student groups attach their LaTeX project as a paper, submit PDF versions,
 * the advisor pins comments on the PDF and finally approves one version that
 * they download and submit themselves.
 */

/** The conference creator is its advisor; everyone they add is a student. */
export type ConferenceRole = 'admin' | 'advisor' | 'student';

/** `completed` = a lecturer explicitly confirmed external submission. */
export type PaperStatus = 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'completed';

export interface ConferencePerson {
    id: string;
    name: string;
    email: string;
}

export interface ConferenceReviewer { email: string; accountId: string | null; name: string }
export interface PaperReview {
    versionId: string;
    reviewer: ConferencePerson;
    decision: ReviewDecision;
    note: string;
    decidedAt: string;
    currentlyAssigned: boolean;
}
export interface ExternalSubmission { versionId: string; confirmedAt: string; confirmedBy: ConferencePerson }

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
    createdBy: ConferencePerson;
    reviewers: ConferenceReviewer[];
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

export interface PdfTextSelection {
    quote: string;
    rects: { page: number; x: number; y: number; width: number; height: number }[];
}

export interface CommentDraft {
    page: number;
    x: number;
    y: number;
    selection?: PdfTextSelection | null;
}

export interface PaperComment {
    id: string;
    versionId: string;
    /** Null means feedback on the whole PDF version. */
    page: number | null;
    /** Pin position as a fraction (0–1) of the page width/height. */
    x: number | null;
    y: number | null;
    text: string;
    /** Images (screenshots, sketches) shown under the comment. */
    attachments: CommentAttachment[];
    author: ConferencePerson;
    authorRole: ConferenceRole;
    createdAt: string;
    resolved: boolean;
    parentId: string | null;
    selection?: PdfTextSelection | null;
}

export type PaperEventType = 'created' | 'submitted' | 'changes_requested' | 'approved' | 'completed' | 'legacy_downloaded';

export interface PaperEvent {
    id: string;
    type: PaperEventType;
    at: string;
    by: ConferencePerson;
    note: string;
    versionNumber: number | null;
}

/**
 * A team of students inside one conference. The advisor creates groups and
 * sends each its own join link; members can add classmates who joined the
 * conference but have no group yet. A student is in at most one group per
 * conference, and the group's papers belong to all of its members.
 */
export interface ConferenceGroup {
    id: string;
    conferenceId: string;
    name: string;
    memberEmails: string[];
    /** Secret part of the group's join link. Only returned to the advisor. */
    inviteCode: string | null;
    createdAt: string;
}

export interface Paper {
    id: string;
    conferenceId: string;
    groupId: string;
    projectId: string;
    title: string;
    /** The group's name and members, kept in step with the group. */
    groupName: string;
    memberEmails: string[];
    status: PaperStatus;
    versions: PaperVersion[];
    comments: PaperComment[];
    history: PaperEvent[];
    approvedVersionId: string | null;
    reviews: PaperReview[];
    externalSubmissions: ExternalSubmission[];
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
    reviewerEmails?: string[];
}

/** A paper always belongs to its author's group. */
export interface CreatePaperInput {
    projectId: string;
    title: string;
}

export interface UpdatePaperInput {
    title: string;
}

export interface CreateCommentInput {
    scope?: 'page' | 'paper';
    parentId?: string;
    versionId: string;
    page?: number | null;
    x?: number | null;
    y?: number | null;
    text: string;
    images: File[];
    selection?: PdfTextSelection | null;
}

export const MAX_COMMENT_IMAGES = 4;
export const MAX_COMMENT_IMAGE_BYTES = 5 * 1024 * 1024;
/** Raster formats only, as the backend accepts: an SVG can carry script. */
export const COMMENT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export type ReviewDecision = 'changes_requested' | 'approved';

export interface ConferenceListRes {
    conferences: ConferenceSummary[];
}

export interface ConferenceDetailRes {
    conference: Conference;
    /** Every group for the advisor; a student sees only their own. */
    groups: ConferenceGroup[];
    papers: Paper[];
    /** Students of the conference who are in no group, e.g. to add to one. */
    ungroupedEmails: string[];
    currentUserRole: ConferenceRole;
}

export interface PaperDetailRes {
    conference: Conference;
    paper: Paper;
    currentUserRole: ConferenceRole;
}

/** A project of the caller that is a paper in a conference. */
export interface PaperLink {
    projectId: string;
    paperId: string;
    paperTitle: string;
    status: PaperStatus;
    conferenceId: string;
    conferenceName: string;
    groupName: string;
}

export interface PaperLinkListRes {
    links: PaperLink[];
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
    /** Set when the link is a group's: joining also puts you in this group. */
    groupName: string | null;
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

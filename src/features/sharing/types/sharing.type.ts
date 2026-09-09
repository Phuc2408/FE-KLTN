export type ProjectRole = "owner" | "editor" | "viewer";
export type InvitationStatus = "pending" | "accepted" | "declined" | "expired" | "revoked";

export interface ProjectMember {
    id: string;
    userId: string;
    name: string;
    email: string;
    role: ProjectRole;
    joinedAt: string;
}

export interface ProjectInvitation {
    id: string;
    email: string;
    role: Exclude<ProjectRole, "owner">;
    status: InvitationStatus;
    invitedByName: string;
    createdAt: string;
    expiresAt: string;
    /** Returned once in mock mode so the invitation flow can be exercised. */
    inviteUrl?: string;
}

export interface ProjectMembersResponse {
    currentUserRole: ProjectRole;
    members: ProjectMember[];
}

export interface ProjectInvitationsResponse {
    invitations: ProjectInvitation[];
}

export interface InvitationDetails {
    projectId: string;
    projectTitle: string;
    inviterName: string;
    email: string;
    role: Exclude<ProjectRole, "owner">;
    status: InvitationStatus;
    expiresAt: string;
}

export interface InvitationActionResponse {
    projectId: string;
    status: "accepted" | "declined";
}

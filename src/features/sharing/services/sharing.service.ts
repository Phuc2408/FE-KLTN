import { clientApi } from "@/lib/api-instance";
import type {
    InvitationActionResponse,
    InvitationDetails,
    ProjectInvitation,
    ProjectInvitationsResponse,
    ProjectMembersResponse,
    ProjectRole,
} from "../types/sharing.type";

type InviteRole = Exclude<ProjectRole, "owner">;

export const sharingService = {
    getMembers: (projectId: string) =>
        clientApi.get<void, ProjectMembersResponse>(`/projects/${projectId}/members`),

    getInvitations: (projectId: string) =>
        clientApi.get<void, ProjectInvitationsResponse>(`/projects/${projectId}/invitations`),

    invite: (projectId: string, email: string, role: InviteRole) =>
        clientApi.post<{ email: string; role: InviteRole }, ProjectInvitation>(
            `/projects/${projectId}/invitations`,
            { email, role }
        ),

    revokeInvitation: (projectId: string, invitationId: string) =>
        clientApi.delete<void, Record<string, never>>(
            `/projects/${projectId}/invitations/${invitationId}`
        ),

    updateMemberRole: (projectId: string, memberId: string, role: InviteRole) =>
        clientApi.patch<{ role: InviteRole }, Record<string, never>>(
            `/projects/${projectId}/members/${memberId}`,
            { role }
        ),

    removeMember: (projectId: string, memberId: string) =>
        clientApi.delete<void, Record<string, never>>(
            `/projects/${projectId}/members/${memberId}`
        ),

    getInvitation: (token: string) =>
        clientApi.get<void, InvitationDetails>(`/invitations/${token}`),

    acceptInvitation: (token: string) =>
        clientApi.post<void, InvitationActionResponse>(`/invitations/${token}/accept`),

    declineInvitation: (token: string) =>
        clientApi.post<void, InvitationActionResponse>(`/invitations/${token}/decline`),
};

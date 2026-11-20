import { clientApi } from "@/lib/api-instance";
import type {
    Conference,
    ConferenceGroup,
    ConferenceInvite,
    ConferenceSettingsInput,
    ConferenceDetailRes,
    ConferenceListRes,
    CreateCommentInput,
    CreateConferenceInput,
    CreatePaperInput,
    Paper,
    PaperByProjectRes,
    PaperComment,
    PaperDetailRes,
    PaperLinkListRes,
    NotificationListRes,
    ReviewDecision,
    UpdatePaperInput,
} from "../types/conference.type";

/**
 * Contract for the conference review workflow.
 *
 * Served by project-service through the gateway (`/conferences`, `/papers`,
 * `/notifications`), and by `lib/mock/conference-store.ts` in mock mode.
 * Notifications are in-app only: the backend sends no e-mail yet.
 */
export const conferenceService = {
    list: () => clientApi.get<void, ConferenceListRes>("/conferences"),

    create: (input: CreateConferenceInput) =>
        clientApi.post<CreateConferenceInput, Conference>("/conferences", input),

    get: (conferenceId: string) =>
        clientApi.get<void, ConferenceDetailRes>(`/conferences/${conferenceId}`),

    update: (conferenceId: string, input: ConferenceSettingsInput) =>
        clientApi.patch<ConferenceSettingsInput, Conference>(`/conferences/${conferenceId}`, input),

    regenerateInvite: (conferenceId: string) =>
        clientApi.post<void, Conference>(`/conferences/${conferenceId}/invite-code`),

    getInvite: (code: string) => clientApi.get<void, ConferenceInvite>(`/conferences/invites/${code}`),

    joinByInvite: (code: string) =>
        clientApi.post<void, { conferenceId: string }>(`/conferences/invites/${code}/join`),

    remove: (conferenceId: string) =>
        clientApi.delete<void, Record<string, never>>(`/conferences/${conferenceId}`),

    setMembers: (conferenceId: string, emails: string[]) =>
        clientApi.put<{ emails: string[] }, Conference>(`/conferences/${conferenceId}/members`, { emails }),

    setReviewers: (conferenceId: string, emails: string[]) =>
        clientApi.put<{ emails: string[] }, Conference>(`/conferences/${conferenceId}/reviewers`, { emails }),

    createPaper: (conferenceId: string, input: CreatePaperInput) =>
        clientApi.post<CreatePaperInput, Paper>(`/conferences/${conferenceId}/papers`, input),

    getPaper: (paperId: string) => clientApi.get<void, PaperDetailRes>(`/papers/${paperId}`),

    /** The caller's projects that are papers in a conference. */
    listPaperLinks: () => clientApi.get<void, PaperLinkListRes>(`/papers/links`),

    updatePaper: (paperId: string, input: UpdatePaperInput) =>
        clientApi.patch<UpdatePaperInput, Paper>(`/papers/${paperId}`, input),

    /** Takes the paper out of its conference; the LaTeX project is kept. */
    removePaper: (paperId: string) => clientApi.delete<void, Record<string, never>>(`/papers/${paperId}`),

    // ---------------------------------------------------------------- groups

    createGroup: (conferenceId: string, name: string) =>
        clientApi.post<{ name: string }, ConferenceGroup>(`/conferences/${conferenceId}/groups`, { name }),

    renameGroup: (conferenceId: string, groupId: string, name: string) =>
        clientApi.patch<{ name: string }, ConferenceGroup>(`/conferences/${conferenceId}/groups/${groupId}`, { name }),

    /** Refused while the group still has papers. */
    deleteGroup: (conferenceId: string, groupId: string) =>
        clientApi.delete<void, Record<string, never>>(`/conferences/${conferenceId}/groups/${groupId}`),

    regenerateGroupInvite: (conferenceId: string, groupId: string) =>
        clientApi.post<void, ConferenceGroup>(`/conferences/${conferenceId}/groups/${groupId}/invite-code`),

    /** Adds conference students who are in no group yet. */
    addGroupMembers: (conferenceId: string, groupId: string, emails: string[]) =>
        clientApi.post<{ emails: string[] }, ConferenceGroup>(
            `/conferences/${conferenceId}/groups/${groupId}/members`,
            { emails }
        ),

    /** The advisor removes anyone; a student only themselves, to leave. */
    removeGroupMember: (conferenceId: string, groupId: string, email: string) =>
        clientApi.delete<void, ConferenceGroup>(
            `/conferences/${conferenceId}/groups/${groupId}/members/${encodeURIComponent(email)}`
        ),

    remindGroup: (conferenceId: string, groupId: string, note = "") =>
        clientApi.post<{ note: string }, { notified: number }>(
            `/conferences/${conferenceId}/groups/${groupId}/remind`,
            { note }
        ),

    getPaperByProject: (projectId: string) =>
        clientApi.get<void, PaperByProjectRes>(`/papers/by-project/${projectId}`),

    submitVersion: (paperId: string, pdf: Blob, fileName: string, note: string, pageCount: number | null) => {
        const formData = new FormData();
        formData.append("pdf", new File([pdf], fileName, { type: "application/pdf" }));
        formData.append("note", note);
        if (pageCount) formData.append("pageCount", String(pageCount));

        return clientApi.post<FormData, Paper>(`/papers/${paperId}/versions`, formData);
    },

    getVersionPdf: (paperId: string, versionId: string) =>
        clientApi.get<void, Blob>(`/papers/${paperId}/versions/${versionId}/pdf`, {
            responseType: "blob",
        }),

    addComment: (paperId: string, { images, ...fields }: CreateCommentInput) => {
        const formData = new FormData();
        Object.entries(fields).forEach(([key, value]) => {
            if (value !== undefined && value !== null) formData.append(key, key === 'selection' ? JSON.stringify(value) : String(value));
        });
        images.forEach((image) => formData.append("images", image, image.name));

        return clientApi.post<FormData, PaperComment>(`/papers/${paperId}/comments`, formData);
    },

    getAttachment: (paperId: string, attachmentId: string) =>
        clientApi.get<void, Blob>(`/papers/${paperId}/attachments/${attachmentId}`, { responseType: "blob" }),

    setCommentResolved: (paperId: string, commentId: string, resolved: boolean) =>
        clientApi.patch<{ resolved: boolean }, PaperComment>(
            `/papers/${paperId}/comments/${commentId}`,
            { resolved }
        ),

    deleteComment: (paperId: string, commentId: string) =>
        clientApi.delete<void, Record<string, never>>(`/papers/${paperId}/comments/${commentId}`),

    review: (paperId: string, decision: ReviewDecision, note: string, versionId: string) =>
        clientApi.post<{ decision: ReviewDecision; note: string; versionId: string }, Paper>(`/papers/${paperId}/review`, {
            decision,
            note,
            versionId,
        }),

    completePaper: (paperId: string, versionId: string) =>
        clientApi.post<{ versionId: string }, Paper>(`/papers/${paperId}/external-submissions`, { versionId }),

    listNotifications: () => clientApi.get<void, NotificationListRes>("/notifications"),

    markNotificationsRead: (ids?: string[]) =>
        clientApi.post<{ ids?: string[] }, Record<string, never>>("/notifications/read", ids ? { ids } : {}),
};

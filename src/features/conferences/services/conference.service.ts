import { clientApi } from "@/lib/api-instance";
import type {
    Conference,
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
    NotificationListRes,
    ReviewDecision,
} from "../types/conference.type";

/**
 * Contract for the conference review workflow.
 *
 * None of these endpoints exist on the gateway yet: `/conferences`, `/papers`
 * and `/notifications` are listed in `PENDING_ENDPOINTS` (lib/mock/adapter.ts),
 * so the mock answers them even when the rest of the app talks to the real
 * backend. The backend should also e-mail what it now only notifies in-app.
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

    createPaper: (conferenceId: string, input: CreatePaperInput) =>
        clientApi.post<CreatePaperInput, Paper>(`/conferences/${conferenceId}/papers`, input),

    getPaper: (paperId: string) => clientApi.get<void, PaperDetailRes>(`/papers/${paperId}`),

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
        Object.entries(fields).forEach(([key, value]) => formData.append(key, String(value)));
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

    review: (paperId: string, decision: ReviewDecision, note: string) =>
        clientApi.post<{ decision: ReviewDecision; note: string }, Paper>(`/papers/${paperId}/review`, {
            decision,
            note,
        }),

    completePaper: (paperId: string) => clientApi.post<void, Paper>(`/papers/${paperId}/complete`),

    listNotifications: () => clientApi.get<void, NotificationListRes>("/notifications"),

    markNotificationsRead: (ids?: string[]) =>
        clientApi.post<{ ids?: string[] }, Record<string, never>>("/notifications/read", ids ? { ids } : {}),
};

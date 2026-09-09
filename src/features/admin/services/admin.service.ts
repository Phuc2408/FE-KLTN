import { clientApi } from "@/lib/api-instance";
import type {
    AccountStatus,
    AdminAuditLogsResponse,
    AdminStats,
    AdminUsersResponse,
    PasswordResetResponse,
} from "../types/admin.type";

export const adminService = {
    getStats: () => clientApi.get<void, AdminStats>("/admin/stats"),

    getUsers: () => clientApi.get<void, AdminUsersResponse>("/admin/users"),

    setAccountStatus: (
        userId: string,
        status: AccountStatus,
        options?: { reason?: string; bannedUntil?: string }
    ) => clientApi.patch<
        { status: AccountStatus; reason?: string; bannedUntil?: string },
        Record<string, never>
    >(`/admin/users/${userId}/status`, { status, ...options }),

    requestPasswordReset: (userId: string) =>
        clientApi.post<void, PasswordResetResponse>(
            `/admin/users/${userId}/password-reset`
        ),

    revokeSessions: (userId: string) =>
        clientApi.post<void, Record<string, never>>(
            `/admin/users/${userId}/revoke-sessions`
        ),

    getAuditLogs: () =>
        clientApi.get<void, AdminAuditLogsResponse>("/admin/audit-logs"),
};

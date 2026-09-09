export type AccountStatus = "active" | "banned";
export type AccountRole = "user" | "admin";

export interface AdminUser {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: AccountRole;
    status: AccountStatus;
    createdAt: string;
    lastLoginAt?: string;
    bannedAt?: string;
    bannedUntil?: string;
    banReason?: string;
}

export interface AdminStats {
    totalUsers: number;
    activeUsers: number;
    bannedUsers: number;
    administrators: number;
}

export type AdminAuditAction =
    | "account.banned"
    | "account.unbanned"
    | "password_reset.requested"
    | "sessions.revoked";

export interface AdminAuditLog {
    id: string;
    action: AdminAuditAction;
    actorName: string;
    actorEmail: string;
    targetUserId: string;
    targetName: string;
    targetEmail: string;
    detail?: string;
    createdAt: string;
}

export interface AdminUsersResponse {
    users: AdminUser[];
}

export interface AdminAuditLogsResponse {
    logs: AdminAuditLog[];
}

export interface PasswordResetResponse {
    sentTo: string;
    expiresAt: string;
}

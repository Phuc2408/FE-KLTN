import type { IUser } from "@/types/base.type";
import type {
    AccountStatus,
    AdminAuditAction,
    AdminAuditLog,
    AdminUser,
} from "@/features/admin/types/admin.type";
import { DEFAULT_MOCK_USER } from "./identity";

interface MockAdminDb {
    users: AdminUser[];
    auditLogs: AdminAuditLog[];
}

const STORAGE_KEY = "kltn-mock-admin-v1";

const oid = () => {
    const hex = "0123456789abcdef";
    let value = "";
    for (let index = 0; index < 24; index += 1) {
        value += hex[Math.floor(Math.random() * 16)];
    }
    return value;
};

const userName = (user: Pick<IUser, "first_name" | "last_name">) =>
    [user.first_name, user.last_name].filter(Boolean).join(" ") || "Unknown user";

const toAdminUser = (user: IUser, createdAt = new Date().toISOString()): AdminUser => ({
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email.toLowerCase(),
    role: user.role,
    status: "active",
    createdAt,
});

const buildSeed = (): MockAdminDb => {
    const now = Date.now();
    const isoDaysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
    const admin: IUser = {
        id: "000000000000000000000099",
        first_name: "Lab",
        last_name: "Administrator",
        email: "admin@ftisu.vn",
        role: "admin",
    };

    return {
        users: [
            { ...toAdminUser(admin, isoDaysAgo(180)), lastLoginAt: isoDaysAgo(0) },
            { ...toAdminUser(DEFAULT_MOCK_USER, isoDaysAgo(90)), lastLoginAt: isoDaysAgo(1) },
            {
                id: "000000000000000000000011",
                firstName: "Minh",
                lastName: "Nguyễn",
                email: "minh.nguyen@uit.edu.vn",
                role: "user",
                status: "active",
                createdAt: isoDaysAgo(45),
                lastLoginAt: isoDaysAgo(3),
            },
            {
                id: "000000000000000000000012",
                firstName: "An",
                lastName: "Trần",
                email: "an.tran@uit.edu.vn",
                role: "user",
                status: "banned",
                createdAt: isoDaysAgo(32),
                lastLoginAt: isoDaysAgo(8),
                bannedAt: isoDaysAgo(2),
                banReason: "Broke the rules on compile resource use.",
            },
        ],
        auditLogs: [],
    };
};

let db: MockAdminDb | null = null;

const load = () => {
    if (db) return db;
    if (typeof window === "undefined") {
        db = buildSeed();
        return db;
    }

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
            db = JSON.parse(raw) as MockAdminDb;
            db.users ??= [];
            db.auditLogs ??= [];
            return db;
        }
    } catch {
        // Corrupted development data is safely replaced with the seed.
    }

    db = buildSeed();
    persist();
    return db;
};

const persist = () => {
    if (typeof window !== "undefined" && db) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }
};

const requireUser = (userId: string) => {
    const user = load().users.find((item) => item.id === userId);
    if (!user) throw new Error("Account not found");
    return user;
};

const addAudit = (
    actor: IUser,
    target: AdminUser,
    action: AdminAuditAction,
    detail?: string
) => {
    load().auditLogs.unshift({
        id: oid(),
        action,
        actorName: userName(actor),
        actorEmail: actor.email,
        targetUserId: target.id,
        targetName: [target.firstName, target.lastName].filter(Boolean).join(" "),
        targetEmail: target.email,
        detail,
        createdAt: new Date().toISOString(),
    });
};

export const mockAdminStore = {
    reset() {
        db = buildSeed();
        persist();
    },

    ensureAccount(user: IUser, recordLogin = false) {
        const state = load();
        let account = state.users.find(
            (item) => item.id === user.id || item.email === user.email.toLowerCase()
        );
        if (!account) {
            account = toAdminUser(user);
            state.users.push(account);
        } else {
            account.firstName = user.first_name;
            account.lastName = user.last_name;
            account.role = user.role;
        }

        if (account.status === "banned" && account.bannedUntil) {
            if (new Date(account.bannedUntil).getTime() <= Date.now()) {
                account.status = "active";
                account.bannedAt = undefined;
                account.bannedUntil = undefined;
                account.banReason = undefined;
            }
        }
        if (recordLogin && account.status === "active") {
            account.lastLoginAt = new Date().toISOString();
        }
        persist();
        return account;
    },

    getStats() {
        const users = load().users;
        return {
            totalUsers: users.length,
            activeUsers: users.filter((user) => user.status === "active").length,
            bannedUsers: users.filter((user) => user.status === "banned").length,
            administrators: users.filter((user) => user.role === "admin").length,
        };
    },

    listUsers() {
        return {
            users: [...load().users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        };
    },

    setStatus(
        userId: string,
        status: AccountStatus,
        actor: IUser,
        options?: { reason?: string; bannedUntil?: string }
    ) {
        const target = requireUser(userId);
        if (target.id === actor.id) throw new Error("You cannot ban yourself");
        if (target.role === "admin") throw new Error("Another administrator’s status cannot be changed");
        if (status !== "active" && status !== "banned") throw new Error("Invalid status");

        if (status === "banned") {
            const reason = options?.reason?.trim();
            if (!reason) throw new Error("Enter a reason for the ban");
            target.status = status;
            target.bannedAt = new Date().toISOString();
            target.bannedUntil = options?.bannedUntil || undefined;
            target.banReason = reason;
            addAudit(
                actor,
                target,
                "account.banned",
                target.bannedUntil
                    ? `${reason} · until ${new Date(target.bannedUntil).toLocaleString("en-GB")}`
                    : `${reason} · indefinitely`
            );
        } else {
            target.status = status;
            target.bannedAt = undefined;
            target.bannedUntil = undefined;
            target.banReason = undefined;
            addAudit(actor, target, "account.unbanned");
        }
        persist();
        return {};
    },

    requestPasswordReset(userId: string, actor: IUser) {
        const target = requireUser(userId);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        addAudit(actor, target, "password_reset.requested", "The reset link is valid for 30 minutes");
        persist();
        return { sentTo: target.email, expiresAt };
    },

    revokeSessions(userId: string, actor: IUser) {
        const target = requireUser(userId);
        addAudit(actor, target, "sessions.revoked", "Revoked every refresh token");
        persist();
        return {};
    },

    listAuditLogs() {
        return { logs: [...load().auditLogs] };
    },
};

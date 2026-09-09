import { beforeEach, describe, expect, it } from "vitest";
import type { IUser } from "@/types/base.type";
import { mockAdminStore } from "./admin-store";

const admin: IUser = { id: "000000000000000000000099", first_name: "Lab", last_name: "Administrator", email: "admin@ftisu.vn", role: "admin" };

describe("admin account operations", () => {
    beforeEach(() => {
        localStorage.clear();
        mockAdminStore.reset();
    });

    it("bans and unbans a member and records both audit events", () => {
        const target = mockAdminStore.listUsers().users.find((user) => user.role === "user" && user.status === "active");
        expect(target).toBeDefined();

        mockAdminStore.setStatus(target!.id, "banned", admin, { reason: "Policy violation" });
        expect(mockAdminStore.listUsers().users.find((user) => user.id === target!.id)?.status).toBe("banned");
        mockAdminStore.setStatus(target!.id, "active", admin);

        const actions = mockAdminStore.listAuditLogs().logs.map((log) => log.action);
        expect(actions).toEqual(expect.arrayContaining(["account.banned", "account.unbanned"]));
    });

    it("cannot ban itself and logs password reset and session revocation", () => {
        expect(() => mockAdminStore.setStatus(admin.id, "banned", admin, { reason: "test" })).toThrow();
        const target = mockAdminStore.listUsers().users.find((user) => user.role === "user")!;
        expect(mockAdminStore.requestPasswordReset(target.id, admin).sentTo).toBe(target.email);
        mockAdminStore.revokeSessions(target.id, admin);
        expect(mockAdminStore.listAuditLogs().logs).toHaveLength(2);
    });
});

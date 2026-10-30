import { describe, expect, it } from "vitest";
import { canAccessAdmin, canCreateConference, projectPermissions } from "./permissions";
import type { IUser } from "@/types/base.type";

describe("project permission policy", () => {
    it.each([
        ["owner", true, true, true],
        ["editor", true, true, false],
        ["viewer", false, false, false],
    ] as const)("maps %s permissions", (role, canEdit, canManageFiles, canManageSharing) => {
        expect(projectPermissions(role)).toMatchObject({ canEdit, canManageFiles, canManageSharing });
    });

    it("allows only administrators into the admin area", () => {
        expect(canAccessAdmin("admin")).toBe(true);
        expect(canAccessAdmin("user")).toBe(false);
    });
});

describe("conference creation permission", () => {
    const student: IUser = {
        id: "student", first_name: "An", last_name: "Nguyễn", email: "an@gm.uit.edu.vn", role: "user",
    };

    it("denies students, legacy profiles and unauthenticated users", () => {
        expect(canCreateConference(student)).toBe(false);
        expect(canCreateConference({ ...student, academicRole: "student" })).toBe(false);
        expect(canCreateConference(null)).toBe(false);
        expect(canCreateConference(undefined)).toBe(false);
    });

    it("allows advisors and administrators", () => {
        expect(canCreateConference({ ...student, academicRole: "advisor" })).toBe(true);
        expect(canCreateConference({ ...student, role: "admin" })).toBe(true);
    });
});

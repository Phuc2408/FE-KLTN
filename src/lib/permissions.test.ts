import { describe, expect, it } from "vitest";
import { canAccessAdmin, projectPermissions } from "./permissions";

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
